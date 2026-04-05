document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('hotAirBalloonGame');
    const ctx = canvas.getContext('2d');

    const scoreValue = document.getElementById('scoreValue');
    const bestScoreValue = document.getElementById('bestScoreValue');
    const statusValue = document.getElementById('statusValue');
    const boostersValue = document.getElementById('boostersValue');
    const overlayMessage = document.getElementById('overlayMessage');
    const restartButton = document.getElementById('restartButton');

    const width = canvas.width;
    const height = canvas.height;

    const boardThickness = 30;
    const baseBoardSpacing = 255;
    const baseWorldSpeed = 2.0;
    const maxSpeedBonus = 2.2;
    const balloonY = height * 0.74;

    const initialFreeSpace = 320;
    const sidePadding = 24;

    const chunkWidthMin = 90;
    const chunkWidthMax = 170;

    const laneMin = 150;
    const laneMax = 240;

    let animationId = null;
    let lastTimestamp = 0;
    let worldTick = 0;
    let spawnDistance = 0;
    let bubbleSpawnDistance = 0;
    let powerupSpawnDistance = 0;

    let isRunning = false;
    let isGameOver = false;
    let score = 0;
    let bestScore = Number(localStorage.getItem('hotAirBalloonBestScore') || 0);

    let boards = [];
    let bubbles = [];
    let powerups = [];
    let cloudLayers = [];

    const keys = { left: false, right: false };
    let pointerTargetX = null;

    const effects = {
        magnetUntil: 0,
        slowerUntil: 0,
        immunityUntil: 0,
    };

    const balloon = {
        x: width / 2,
        radius: 24,
        basketWidth: 30,
        basketHeight: 20,
        velocityX: 0,
        ropeHeight: 18,
    };

    bestScoreValue.textContent = String(bestScore);

    function now() {
        return performance.now();
    }

    function hasMagnet() {
        return now() < effects.magnetUntil;
    }

    function hasSlower() {
        return now() < effects.slowerUntil;
    }

    function hasImmunity() {
        return now() < effects.immunityUntil;
    }

    function getWorldSpeed() {
        const progress = Math.min(score, 180) / 180;
        const normalSpeed = baseWorldSpeed + maxSpeedBonus * progress;
        return hasSlower() ? normalSpeed * 0.62 : normalSpeed;
    }

    function updateBoostersLabel() {
        const labels = [];
        const current = now();

        if (current < effects.magnetUntil) {
            labels.push(`Магнит ${Math.ceil((effects.magnetUntil - current) / 1000)}с`);
        }
        if (current < effects.slowerUntil) {
            labels.push(`Замедление ${Math.ceil((effects.slowerUntil - current) / 1000)}с`);
        }
        if (current < effects.immunityUntil) {
            labels.push(`Иммунитет ${Math.ceil((effects.immunityUntil - current) / 1000)}с`);
        }

        boostersValue.textContent = labels.length ? labels.join(' • ') : 'Нет';
    }

    function resetEffects() {
        effects.magnetUntil = 0;
        effects.slowerUntil = 0;
        effects.immunityUntil = 0;
    }

    function createClouds() {
        cloudLayers = [
            { x: 120, y: 100, scale: 1.1, speed: 0.20 },
            { x: 360, y: 160, scale: 0.9, speed: 0.15 },
            { x: 670, y: 110, scale: 1.0, speed: 0.18 },
            { x: 810, y: 220, scale: 0.72, speed: 0.12 },
            { x: 220, y: 260, scale: 0.82, speed: 0.14 },
        ];
    }

    function randomBetween(min, max) {
        return min + Math.random() * (max - min);
    }

    function createTwoChunkPattern() {
        const leftWidth = randomBetween(chunkWidthMin + 10, chunkWidthMax);
        const rightWidth = randomBetween(chunkWidthMin + 10, chunkWidthMax);

        const leftX = sidePadding + Math.random() * 48;
        let rightX = width - sidePadding - rightWidth - Math.random() * 48;

        const minMiddleLane = randomBetween(laneMin + 20, laneMax + 20);
        if (rightX - (leftX + leftWidth) < minMiddleLane) {
            rightX = leftX + leftWidth + minMiddleLane;
        }

        if (rightX + rightWidth > width - sidePadding) {
            rightX = width - sidePadding - rightWidth;
        }

        return [
            { x: leftX, width: leftWidth },
            { x: rightX, width: rightWidth },
        ];
    }

    function createThreeChunkPattern() {
        const leftWidth = randomBetween(chunkWidthMin - 10, chunkWidthMax - 20);
        const centerWidth = randomBetween(chunkWidthMin - 20, chunkWidthMax - 30);
        const rightWidth = randomBetween(chunkWidthMin - 10, chunkWidthMax - 20);

        const leftX = sidePadding + Math.random() * 36;
        const lane1 = randomBetween(laneMin, laneMax);
        const lane2 = randomBetween(laneMin, laneMax);

        const centerX = leftX + leftWidth + lane1;
        const rightX = centerX + centerWidth + lane2;

        if (rightX + rightWidth > width - sidePadding) {
            return createTwoChunkPattern();
        }

        return [
            { x: leftX, width: leftWidth },
            { x: centerX, width: centerWidth },
            { x: rightX, width: rightWidth },
        ];
    }

    function createBoard(y) {
        const chunks = Math.random() < 0.65
            ? createTwoChunkPattern()
            : createThreeChunkPattern();

        return {
            y,
            thickness: boardThickness,
            chunks,
            passed: false,
        };
    }

    function createInitialBoards() {
        boards = [];
        const firstBoardY = balloonY - initialFreeSpace;

        for (let i = 0; i < 5; i += 1) {
            boards.push(createBoard(firstBoardY - i * baseBoardSpacing));
        }

        spawnDistance = 0;
    }

    function createBubble(y = -20) {
        return {
            x: 60 + Math.random() * (width - 120),
            y,
            radius: 10 + Math.random() * 4,
            wobble: Math.random() * Math.PI * 2,
        };
    }

    function createPowerup(y = -60) {
        const types = ['magnet', 'slower', 'immunity'];
        const type = types[Math.floor(Math.random() * types.length)];
        return {
            type,
            x: 70 + Math.random() * (width - 140),
            y,
            radius: 16,
            pulse: Math.random() * Math.PI * 2,
        };
    }

    function resetGame() {
        cancelAnimationFrame(animationId);

        isRunning = false;
        isGameOver = false;
        score = 0;
        worldTick = 0;
        lastTimestamp = 0;
        bubbleSpawnDistance = 0;
        powerupSpawnDistance = 0;
        pointerTargetX = null;
        balloon.x = width / 2;
        balloon.velocityX = 0;
        bubbles = [];
        powerups = [];
        resetEffects();
        createClouds();
        createInitialBoards();

        scoreValue.textContent = '0';
        statusValue.textContent = 'Готово';
        updateBoostersLabel();

        overlayMessage.classList.remove('hidden');
        overlayMessage.innerHTML = `
            <div>
                <h2 class="h4 mb-2">Нажмите пробел, A / D, ← / → или клик</h2>
                <p class="mb-0 text-secondary">Шар поднимается сам. Смещайтесь в стороны, собирайте пузыри и ловите усиления.</p>
            </div>
        `;

        draw();
    }

    function startGame() {
        if (isRunning) {
            return;
        }

        if (isGameOver) {
            resetGame();
        }

        isRunning = true;
        statusValue.textContent = 'Игра идёт';
        overlayMessage.classList.add('hidden');
        animationId = requestAnimationFrame(loop);
    }

    function activatePowerup(type) {
        const current = now();
        if (type === 'magnet') {
            effects.magnetUntil = current + 15000;
        } else if (type === 'slower') {
            effects.slowerUntil = current + 8000;
        } else if (type === 'immunity') {
            effects.immunityUntil = current + 15000;
        }
        updateBoostersLabel();
    }

    function updateBalloon(frameUnit) {
        const targetSpeed = 5.8;
        const acceleration = 0.48 * frameUnit;
        const friction = 0.84;

        if (keys.left && !keys.right) {
            balloon.velocityX -= acceleration;
        } else if (keys.right && !keys.left) {
            balloon.velocityX += acceleration;
        }

        if (pointerTargetX !== null) {
            const deltaX = pointerTargetX - balloon.x;
            balloon.velocityX += Math.max(-0.32, Math.min(0.32, deltaX * 0.0035)) * frameUnit;
        }

        balloon.velocityX *= friction;
        balloon.velocityX = Math.max(-targetSpeed, Math.min(targetSpeed, balloon.velocityX));
        balloon.x += balloon.velocityX * frameUnit;
        balloon.x = Math.max(balloon.radius + 18, Math.min(width - balloon.radius - 18, balloon.x));
    }

    function maybeSpawnBoard(worldShift) {
        spawnDistance += worldShift;
        while (spawnDistance >= baseBoardSpacing) {
            spawnDistance -= baseBoardSpacing;
            const topMostY = boards.length ? Math.min(...boards.map((board) => board.y)) : 0;
            boards.push(createBoard(topMostY - baseBoardSpacing));
        }
    }

    function maybeSpawnBubble(worldShift) {
        bubbleSpawnDistance += worldShift;
        const threshold = 105;
        while (bubbleSpawnDistance >= threshold) {
            bubbleSpawnDistance -= threshold;
            if (Math.random() < 0.78) {
                bubbles.push(createBubble(-40 - Math.random() * 120));
            }
        }
    }

    function maybeSpawnPowerup(worldShift) {
        powerupSpawnDistance += worldShift;
        const threshold = 540;
        if (powerupSpawnDistance >= threshold) {
            powerupSpawnDistance = 0;
            if (Math.random() < 0.72) {
                powerups.push(createPowerup(-80 - Math.random() * 100));
            }
        }
    }

    function updateBoards(worldShift) {
        boards.forEach((board) => {
            board.y += worldShift;

            if (!board.passed && board.y > balloonY) {
                board.passed = true;
                score += 1;
            }
        });

        boards = boards.filter((board) => board.y < height + 80);
    }

    function collectBubble(index) {
        bubbles.splice(index, 1);
        score += 10;
    }

    function updateBubbles(worldShift, frameUnit) {
        for (let i = bubbles.length - 1; i >= 0; i -= 1) {
            const bubble = bubbles[i];
            bubble.y += worldShift;
            bubble.wobble += 0.06 * frameUnit;
            bubble.x += Math.sin(bubble.wobble) * 0.5 * frameUnit;

            const dx = balloon.x - bubble.x;
            const dy = balloonY - bubble.y;
            const distance = Math.hypot(dx, dy);

            if (hasMagnet() && distance < 200) {
                bubble.x += dx * 0.06 * frameUnit;
                bubble.y += dy * 0.06 * frameUnit;
            }

            if (distance < balloon.radius + bubble.radius + 2) {
                collectBubble(i);
                continue;
            }

            if (bubble.y > height + 40) {
                bubbles.splice(i, 1);
            }
        }
    }

    function updatePowerups(worldShift, frameUnit) {
        for (let i = powerups.length - 1; i >= 0; i -= 1) {
            const powerup = powerups[i];
            powerup.y += worldShift;
            powerup.pulse += 0.08 * frameUnit;

            const dx = balloon.x - powerup.x;
            const dy = balloonY - powerup.y;
            const distance = Math.hypot(dx, dy);

            if (distance < balloon.radius + powerup.radius + 2) {
                activatePowerup(powerup.type);
                powerups.splice(i, 1);
                continue;
            }

            if (powerup.y > height + 60) {
                powerups.splice(i, 1);
            }
        }
    }

    function checkCollision() {
        const hitTop = balloonY - balloon.radius < 24;
        const hitBottom = balloonY + balloon.radius + balloon.basketHeight > height - 18;

        if ((hitTop || hitBottom) && !hasImmunity()) {
            gameOver();
            return;
        }

        for (const board of boards) {
            const overlapsY =
                balloonY + balloon.radius > board.y &&
                balloonY - balloon.radius - balloon.basketHeight < board.y + board.thickness;

            if (!overlapsY) {
                continue;
            }

            for (const chunk of board.chunks) {
                const overlapsX =
                    balloon.x + balloon.radius > chunk.x &&
                    balloon.x - balloon.radius < chunk.x + chunk.width;

                if (overlapsX && !hasImmunity()) {
                    gameOver();
                    return;
                }
            }
        }
    }

    function updateClouds(frameUnit) {
        cloudLayers.forEach((cloud) => {
            cloud.y += cloud.speed * frameUnit;
            if (cloud.y > height + 40) {
                cloud.y = -30;
                cloud.x = 70 + Math.random() * (width - 140);
            }
        });
    }

    function update(deltaTime) {
        const frameUnit = deltaTime / (1000 / 60);
        const worldSpeed = getWorldSpeed();
        const worldShift = worldSpeed * frameUnit;

        worldTick += worldShift;

        updateBalloon(frameUnit);
        updateClouds(frameUnit);
        maybeSpawnBoard(worldShift);
        maybeSpawnBubble(worldShift);
        maybeSpawnPowerup(worldShift);
        updateBoards(worldShift);
        updateBubbles(worldShift, frameUnit);
        updatePowerups(worldShift, frameUnit);
        checkCollision();

        scoreValue.textContent = String(score);
        updateBoostersLabel();
    }

    function gameOver() {
        if (isGameOver) {
            return;
        }

        isRunning = false;
        isGameOver = true;
        cancelAnimationFrame(animationId);
        statusValue.textContent = 'Проигрыш';
        updateBoostersLabel();

        if (score > bestScore) {
            bestScore = score;
            localStorage.setItem('hotAirBalloonBestScore', String(bestScore));
            bestScoreValue.textContent = String(bestScore);
        }

        overlayMessage.classList.remove('hidden');
        overlayMessage.innerHTML = `
            <div>
                <h2 class="h4 mb-2">Полет окончен</h2>
                <p class="mb-1 text-secondary">Ваш результат: <strong>${score}</strong></p>
                <p class="mb-0 text-secondary">Нажмите «Начать заново» или пробел, чтобы снова подняться в небо.</p>
            </div>
        `;

        draw();
    }

    function drawCloud(x, y, scale) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(scale, scale);
        ctx.fillStyle = 'rgba(255,255,255,0.88)';

        ctx.beginPath();
        ctx.arc(0, 0, 18, 0, Math.PI * 2);
        ctx.arc(22, -10, 22, 0, Math.PI * 2);
        ctx.arc(48, 0, 18, 0, Math.PI * 2);
        ctx.arc(24, 8, 24, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    function drawBackground() {
        const gradient = ctx.createLinearGradient(0, 0, 0, height);
        gradient.addColorStop(0, '#93c5fd');
        gradient.addColorStop(0.55, '#dbeafe');
        gradient.addColorStop(1, '#f8fafc');

        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, width, height);

        ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
        for (let i = 0; i < 9; i += 1) {
            const y = ((worldTick * 0.5 + i * 80) % (height + 80)) - 40;
            ctx.fillRect(0, y, width, 2);
        }

        cloudLayers.forEach((cloud) => drawCloud(cloud.x, cloud.y, cloud.scale));

        ctx.fillStyle = '#fde68a';
        ctx.beginPath();
        ctx.arc(width - 95, 84, 34, 0, Math.PI * 2);
        ctx.fill();
    }

    function drawSpikeChunk(x, y, chunkWidth) {
        const bodyInset = 6;
        const spikeSize = 12;

        ctx.fillStyle = '#6b7280';
        ctx.fillRect(x, y + bodyInset, chunkWidth, boardThickness - bodyInset * 2);

        ctx.fillStyle = '#4b5563';
        const spikeCount = Math.max(3, Math.floor(chunkWidth / spikeSize));

        for (let i = 0; i < spikeCount; i += 1) {
            const spikeX = x + i * spikeSize;

            ctx.beginPath();
            ctx.moveTo(spikeX, y + bodyInset);
            ctx.lineTo(spikeX + spikeSize / 2, y);
            ctx.lineTo(spikeX + spikeSize, y + bodyInset);
            ctx.closePath();
            ctx.fill();

            ctx.beginPath();
            ctx.moveTo(spikeX, y + boardThickness - bodyInset);
            ctx.lineTo(spikeX + spikeSize / 2, y + boardThickness);
            ctx.lineTo(spikeX + spikeSize, y + boardThickness - bodyInset);
            ctx.closePath();
            ctx.fill();
        }

        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.fillRect(x + 8, y + bodyInset + 3, Math.max(0, chunkWidth - 16), 3);

        ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y + bodyInset, chunkWidth, boardThickness - bodyInset * 2);
    }

    function drawBoards() {
        boards.forEach((board) => {
            board.chunks.forEach((chunk) => {
                drawSpikeChunk(chunk.x, board.y, chunk.width);
            });
        });
    }

    function drawBubble(bubble) {
        ctx.save();
        ctx.translate(bubble.x, bubble.y);
        const pulse = 1 + Math.sin(bubble.wobble) * 0.04;
        ctx.scale(pulse, pulse);

        ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
        ctx.beginPath();
        ctx.arc(0, 0, bubble.radius + 2, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, bubble.radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = 'rgba(255,255,255,0.9)';
        ctx.beginPath();
        ctx.arc(-bubble.radius * 0.3, -bubble.radius * 0.35, bubble.radius * 0.25, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    function drawPowerup(powerup) {
        const colors = {
            magnet: '#60a5fa',
            slower: '#4ade80',
            immunity: '#f87171',
        };
        const labels = {
            magnet: 'M',
            slower: 'S',
            immunity: 'I',
        };

        const pulseScale = 1 + Math.sin(powerup.pulse) * 0.08;

        ctx.save();
        ctx.translate(powerup.x, powerup.y);
        ctx.scale(pulseScale, pulseScale);

        ctx.fillStyle = colors[powerup.type];
        ctx.beginPath();
        ctx.arc(0, 0, powerup.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 17px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(labels[powerup.type], 0, 1);

        ctx.restore();
    }

    function drawBalloon() {
        ctx.save();
        ctx.translate(balloon.x, balloonY);

        const immunity = hasImmunity();

        if (immunity) {
            const colors = ['#ef4444', '#facc15', '#60a5fa'];
            colors.forEach((color, index) => {
                ctx.fillStyle = color;
                ctx.beginPath();
                ctx.moveTo(-balloon.radius + index * 16, 0);
                ctx.bezierCurveTo(-16 + index * 12, -34, 10 + index * 6, -34, balloon.radius - index * 8, 0);
                ctx.lineTo(0, 0);
                ctx.closePath();
                ctx.fill();
            });
        } else {
            const bodyGradient = ctx.createLinearGradient(0, -balloon.radius, 0, balloon.radius);
            bodyGradient.addColorStop(0, '#f8fafc');
            bodyGradient.addColorStop(1, '#cbd5e1');
            ctx.fillStyle = bodyGradient;
            ctx.beginPath();
            ctx.ellipse(0, 0, balloon.radius, balloon.radius + 8, 0, 0, Math.PI * 2);
            ctx.fill();
        }

        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 0, balloon.radius, balloon.radius + 8, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.ellipse(-8, -10, 8, 12, 0.4, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-12, balloon.radius - 2);
        ctx.lineTo(-8, balloon.radius + balloon.ropeHeight);
        ctx.moveTo(12, balloon.radius - 2);
        ctx.lineTo(8, balloon.radius + balloon.ropeHeight);
        ctx.stroke();

        ctx.fillStyle = '#8b5e34';
        ctx.fillRect(-balloon.basketWidth / 2, balloon.radius + balloon.ropeHeight, balloon.basketWidth, balloon.basketHeight);
        ctx.strokeStyle = '#6f4a29';
        ctx.strokeRect(-balloon.basketWidth / 2, balloon.radius + balloon.ropeHeight, balloon.basketWidth, balloon.basketHeight);

        if (hasMagnet()) {
            ctx.strokeStyle = 'rgba(96,165,250,0.55)';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(0, 0, 80 + Math.sin(worldTick * 0.06) * 4, 0, Math.PI * 2);
            ctx.stroke();
        }

        ctx.restore();
    }

    function draw() {
        ctx.clearRect(0, 0, width, height);
        drawBackground();
        drawBoards();
        bubbles.forEach(drawBubble);
        powerups.forEach(drawPowerup);
        drawBalloon();
    }

    function loop(timestamp) {
        if (!lastTimestamp) {
            lastTimestamp = timestamp;
        }

        const deltaTime = Math.min(timestamp - lastTimestamp, 32);
        lastTimestamp = timestamp;

        update(deltaTime);
        draw();

        if (isRunning) {
            animationId = requestAnimationFrame(loop);
        }
    }

    function setPointerTargetFromEvent(event) {
        const rect = canvas.getBoundingClientRect();
        const relativeX = ((event.clientX - rect.left) / rect.width) * width;
        pointerTargetX = Math.max(0, Math.min(width, relativeX));
    }

    function handleKeyDown(event) {
        if (event.code === 'KeyA' || event.code === 'ArrowLeft') {
            event.preventDefault();
            keys.left = true;
            startGame();
            return;
        }

        if (event.code === 'KeyD' || event.code === 'ArrowRight') {
            event.preventDefault();
            keys.right = true;
            startGame();
            return;
        }

        if (event.code === 'Space') {
            event.preventDefault();
            if (isGameOver) {
                resetGame();
            }
            startGame();
        }
    }

    function handleKeyUp(event) {
        if (event.code === 'KeyA' || event.code === 'ArrowLeft') {
            keys.left = false;
        }
        if (event.code === 'KeyD' || event.code === 'ArrowRight') {
            keys.right = false;
        }
    }

    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('keyup', handleKeyUp);

    canvas.addEventListener('pointerdown', (event) => {
        if (isGameOver) {
            resetGame();
        }
        setPointerTargetFromEvent(event);
        startGame();
    });

    canvas.addEventListener('pointermove', (event) => {
        if (event.buttons || event.pointerType === 'touch') {
            setPointerTargetFromEvent(event);
        }
    });

    canvas.addEventListener('pointerleave', () => {
        pointerTargetX = null;
    });

    restartButton.addEventListener('click', resetGame);

    resetGame();
});