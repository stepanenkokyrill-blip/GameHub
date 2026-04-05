document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('dinoGame');
    const ctx = canvas.getContext('2d');
    const scoreValue = document.getElementById('scoreValue');
    const bestScoreValue = document.getElementById('bestScoreValue');
    const statusValue = document.getElementById('statusValue');
    const overlayMessage = document.getElementById('overlayMessage');
    const restartButton = document.getElementById('restartButton');

    const groundY = canvas.height - 56;

    const gravity = 0.38;
    const jumpForce = -10.2;

    const baseSpeed = 4.2;
    const maxSpeedBonus = 4.0;

    let animationId;
    let lastTimestamp = 0;
    let animationTick = 0;

    let isRunning = false;
    let isGameOver = false;
    let score = 0;
    let bestScore = Number(localStorage.getItem('dinoBestScore') || 0);
    let speed = baseSpeed;
    let groundOffset = 0;

    let spawnTimer = 1400;
    let obstacles = [];

    const dino = {
        x: 90,
        y: groundY - 48,
        width: 42,
        height: 48,
        velocityY: 0,
        jumping: false,
        legSwap: false,
    };

    bestScoreValue.textContent = bestScore;

    function getDifficultyProgress() {
        return Math.min(score, 300) / 300;
    }

    function getNextSpawnDelay() {
        const progress = getDifficultyProgress();

        const minDelay = 1700 - progress * 500; // 1700 -> 1200 ms
        const maxDelay = 2300 - progress * 700; // 2300 -> 1600 ms

        return Math.floor(minDelay + Math.random() * (maxDelay - minDelay));
    }

    function resetGame() {
        cancelAnimationFrame(animationId);

        isRunning = false;
        isGameOver = false;
        score = 0;
        speed = baseSpeed;
        groundOffset = 0;
        animationTick = 0;
        lastTimestamp = 0;

        spawnTimer = 1500;
        obstacles = [];

        dino.y = groundY - dino.height;
        dino.velocityY = 0;
        dino.jumping = false;
        dino.legSwap = false;

        overlayMessage.classList.remove('hidden');
        overlayMessage.innerHTML = `
            <div>
                <h2 class="h4 mb-2">Нажмите пробел, ↑ или клик</h2>
                <p class="mb-0 text-secondary">Начните игру и перепрыгивайте препятствия.</p>
            </div>
        `;

        scoreValue.textContent = '0';
        statusValue.textContent = 'Готово';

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
        overlayMessage.classList.add('hidden');
        statusValue.textContent = 'Игра идёт';
        animationId = requestAnimationFrame(loop);
    }

    function jump() {
        if (!isRunning) {
            startGame();
        }

        if (dino.jumping || isGameOver) {
            return;
        }

        dino.velocityY = jumpForce;
        dino.jumping = true;
    }

    function createCactusPart(offsetX = 0) {
        const tall = Math.random() > 0.55;
        const width = tall ? 24 + Math.random() * 6 : 18 + Math.random() * 8;
        const height = tall ? 48 + Math.random() * 10 : 32 + Math.random() * 8;

        return {
            offsetX,
            width,
            height,
            y: groundY - height,
        };
    }

    function addObstacle() {
        const makeDouble = Math.random() < 0.35;

        if (makeDouble) {
            const first = createCactusPart(0);
            const gap = 10 + Math.random() * 8;
            const second = createCactusPart(first.width + gap);

            obstacles.push({
                x: canvas.width + 20,
                parts: [first, second],
                width: second.offsetX + second.width,
            });
            return;
        }

        const single = createCactusPart(0);

        obstacles.push({
            x: canvas.width + 20,
            parts: [single],
            width: single.width,
        });
    }

    function update(deltaTime) {
        const frameUnit = deltaTime / (1000 / 60);

        animationTick += frameUnit;
        score += 0.10 * frameUnit;

        const progress = getDifficultyProgress();
        speed = baseSpeed + maxSpeedBonus * progress;

        scoreValue.textContent = Math.floor(score);

        groundOffset = (groundOffset + speed * frameUnit) % 40;

        dino.velocityY += gravity * frameUnit;
        dino.y += dino.velocityY * frameUnit;

        if (dino.y >= groundY - dino.height) {
            dino.y = groundY - dino.height;
            dino.velocityY = 0;
            dino.jumping = false;
        }

        spawnTimer -= deltaTime;
        if (spawnTimer <= 0) {
            addObstacle();
            spawnTimer = getNextSpawnDelay();
        }

        obstacles.forEach((obstacle) => {
            obstacle.x -= speed * frameUnit;
        });

        obstacles = obstacles.filter((obstacle) => obstacle.x + obstacle.width > -20);

        dino.legSwap = !dino.jumping && Math.floor(animationTick / 6) % 2 === 0;

        checkCollision();
    }

    function checkCollision() {
        const padding = 6;

        const dinoHitbox = {
            x: dino.x + padding,
            y: dino.y + padding,
            width: dino.width - padding * 2,
            height: dino.height - padding,
        };

        for (const obstacle of obstacles) {
            for (const part of obstacle.parts) {
                const cactusX = obstacle.x + part.offsetX;
                const cactusY = part.y;

                const hit =
                    dinoHitbox.x < cactusX + part.width &&
                    dinoHitbox.x + dinoHitbox.width > cactusX &&
                    dinoHitbox.y < cactusY + part.height &&
                    dinoHitbox.y + dinoHitbox.height > cactusY;

                if (hit) {
                    gameOver();
                    return;
                }
            }
        }
    }

    function gameOver() {
        isRunning = false;
        isGameOver = true;
        cancelAnimationFrame(animationId);

        statusValue.textContent = 'Проигрыш';

        const finalScore = Math.floor(score);
        if (finalScore > bestScore) {
            bestScore = finalScore;
            localStorage.setItem('dinoBestScore', String(bestScore));
            bestScoreValue.textContent = String(bestScore);
        }

        overlayMessage.classList.remove('hidden');
        overlayMessage.innerHTML = `
            <div>
                <h2 class="h4 mb-2">Игра окончена</h2>
                <p class="mb-1 text-secondary">Ваш результат: <strong>${finalScore}</strong></p>
                <p class="mb-0 text-secondary">Нажмите кнопку «Начать заново» или пробел для новой попытки.</p>
            </div>
        `;

        draw();
    }

    function drawCloud(x, y, scale = 1) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(scale, scale);
        ctx.fillStyle = '#dbeafe';

        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.arc(14, -8, 14, 0, Math.PI * 2);
        ctx.arc(30, 0, 12, 0, Math.PI * 2);
        ctx.arc(16, 6, 16, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    function drawDino() {
        ctx.save();
        ctx.translate(dino.x, dino.y);
        ctx.fillStyle = '#111827';

        ctx.fillRect(8, 12, 24, 28);
        ctx.fillRect(22, 0, 16, 18);
        ctx.fillRect(34, 6, 10, 6);
        ctx.fillRect(30, 18, 8, 6);
        ctx.fillRect(12, 40, 6, 8);
        ctx.fillRect(24, 40, 6, 8);
        ctx.fillRect(0, 18, 10, 6);

        if (!dino.jumping) {
            if (dino.legSwap) {
                ctx.fillRect(12, 44, 6, 10);
                ctx.fillRect(26, 42, 6, 12);
            } else {
                ctx.fillRect(12, 42, 6, 12);
                ctx.fillRect(26, 44, 6, 10);
            }
        } else {
            ctx.fillRect(12, 44, 6, 10);
            ctx.fillRect(26, 44, 6, 10);
        }

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(28, 5, 3, 3);

        ctx.restore();
    }

    function drawSingleCactus(x, y, width, height) {
        ctx.fillRect(x, y, width, height);
        ctx.fillRect(x - 4, y + 10, 4, 8);
        ctx.fillRect(x + width, y + 18, 4, 8);
        ctx.fillRect(x + width * 0.4, y - 6, 4, 8);
    }

    function drawObstacles() {
        ctx.fillStyle = '#166534';

        obstacles.forEach((obstacle) => {
            obstacle.parts.forEach((part) => {
                drawSingleCactus(
                    obstacle.x + part.offsetX,
                    part.y,
                    part.width,
                    part.height
                );
            });
        });
    }

    function drawGround() {
        ctx.strokeStyle = '#4b5563';
        ctx.lineWidth = 2;

        ctx.beginPath();
        ctx.moveTo(0, groundY + 1);
        ctx.lineTo(canvas.width, groundY + 1);
        ctx.stroke();

        ctx.fillStyle = '#9ca3af';
        for (let x = -groundOffset; x < canvas.width + 40; x += 40) {
            ctx.fillRect(x, groundY + 10, 18, 3);
            ctx.fillRect(x + 24, groundY + 16, 10, 3);
        }
    }

    function drawBackground() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        const skyGradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
        skyGradient.addColorStop(0, '#eff6ff');
        skyGradient.addColorStop(1, '#ffffff');

        ctx.fillStyle = skyGradient;
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        drawCloud(120, 70, 1);
        drawCloud(300, 110, 0.8);
        drawCloud(620, 80, 1.1);
        drawCloud(780, 120, 0.75);

        ctx.fillStyle = '#fef3c7';
        ctx.beginPath();
        ctx.arc(canvas.width - 80, 65, 26, 0, Math.PI * 2);
        ctx.fill();
    }

    function draw() {
        drawBackground();
        drawGround();
        drawObstacles();
        drawDino();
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

    function handleAction(event) {
        if (event.type === 'keydown') {
            const allowedKeys = ['Space', 'ArrowUp'];
            if (!allowedKeys.includes(event.code)) {
                return;
            }
            event.preventDefault();
        }

        if (isGameOver) {
            resetGame();
            startGame();
            jump();
            return;
        }

        jump();
    }

    document.addEventListener('keydown', handleAction);
    canvas.addEventListener('pointerdown', handleAction);
    restartButton.addEventListener('click', resetGame);

    resetGame();
});