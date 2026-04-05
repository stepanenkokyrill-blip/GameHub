document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('flappyGame');
    const ctx = canvas.getContext('2d');

    const scoreValue = document.getElementById('scoreValue');
    const bestScoreValue = document.getElementById('bestScoreValue');
    const statusValue = document.getElementById('statusValue');
    const overlayMessage = document.getElementById('overlayMessage');
    const restartButton = document.getElementById('restartButton');

    const width = canvas.width;
    const height = canvas.height;
    const groundHeight = 70;

    const gravity = 0.26;
    const flapStrength = -5.6;
    const basePipeSpeed = 1.85;
    const maxPipeSpeedBonus = 0.9;
    const pipeWidth = 72;
    const pipeGap = 150;
    const pipeSpacing = 260;
    const minPipeTop = 60;
    const maxPipeBottomMargin = 110;

    let animationId = null;
    let lastTimestamp = 0;
    let frameCount = 0;

    let isRunning = false;
    let isGameOver = false;
    let score = 0;
    let bestScore = Number(localStorage.getItem('flappyBestScore') || 0);
    let pipeSpeed = basePipeSpeed;

    const bird = {
        x: 150,
        y: height / 2 - 10,
        width: 34,
        height: 26,
        velocityY: 0,
        rotation: 0
    };

    let pipes = [];

    bestScoreValue.textContent = String(bestScore);

    function getDifficultyProgress() {
        return Math.min(score, 35) / 35;
    }

    function randomPipeTopHeight() {
        const maxTopHeight = height - groundHeight - pipeGap - maxPipeBottomMargin;
        return Math.floor(Math.random() * (maxTopHeight - minPipeTop + 1) + minPipeTop);
    }

    function createPipe(x) {
        const topHeight = randomPipeTopHeight();

        return {
            x,
            width: pipeWidth,
            topHeight,
            bottomY: topHeight + pipeGap,
            passed: false
        };
    }

    function createInitialPipes() {
        pipes = [];
        for (let i = 0; i < 4; i++) {
            pipes.push(createPipe(width + 220 + i * pipeSpacing));
        }
    }

    function resetGame() {
        cancelAnimationFrame(animationId);

        isRunning = false;
        isGameOver = false;
        score = 0;
        pipeSpeed = basePipeSpeed;
        frameCount = 0;
        lastTimestamp = 0;

        bird.y = height / 2 - 10;
        bird.velocityY = 0;
        bird.rotation = 0;

        createInitialPipes();

        scoreValue.textContent = '0';
        statusValue.textContent = 'Готово';

        overlayMessage.classList.remove('d-none');
        overlayMessage.innerHTML = `
            <h2 class="h4 mb-2">Нажмите пробел, ↑ или клик</h2>
            <p class="mb-0 text-secondary">Начните игру и пролетайте между трубами.</p>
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
        overlayMessage.classList.add('d-none');
        animationId = requestAnimationFrame(loop);
    }

    function flap() {
        if (!isRunning) {
            startGame();
        }

        if (isGameOver) {
            return;
        }

        bird.velocityY = flapStrength;
    }

    function updateBird(frameUnit) {
        bird.velocityY += gravity * frameUnit;
        bird.y += bird.velocityY * frameUnit;

        if (bird.velocityY < -3) {
            bird.rotation = -0.28;
        } else if (bird.velocityY < 1.5) {
            bird.rotation = 0.05;
        } else {
            bird.rotation = Math.min(0.5, bird.rotation + 0.03 * frameUnit);
        }

        if (bird.y < 0) {
            bird.y = 0;
            bird.velocityY = 0;
        }

        if (bird.y + bird.height >= height - groundHeight) {
            bird.y = height - groundHeight - bird.height;
            gameOver();
        }
    }

    function updatePipes(frameUnit) {
        pipes.forEach((pipe) => {
            pipe.x -= pipeSpeed * frameUnit;

            if (!pipe.passed && pipe.x + pipe.width < bird.x) {
                pipe.passed = true;
                score += 1;
                scoreValue.textContent = String(score);
            }
        });

        if (pipes.length && pipes[0].x + pipes[0].width < -30) {
            pipes.shift();
        }

        const lastPipe = pipes[pipes.length - 1];
        if (lastPipe && lastPipe.x < width - pipeSpacing) {
            pipes.push(createPipe(width + 40));
        }
    }

    function checkCollision() {
        const birdHitbox = {
            x: bird.x + 4,
            y: bird.y + 3,
            width: bird.width - 8,
            height: bird.height - 6
        };

        for (const pipe of pipes) {
            const hitsPipeHorizontally =
                birdHitbox.x < pipe.x + pipe.width &&
                birdHitbox.x + birdHitbox.width > pipe.x;

            const hitsTopPipe = birdHitbox.y < pipe.topHeight;

            const hitsBottomPipe =
                birdHitbox.y + birdHitbox.height > pipe.bottomY &&
                birdHitbox.y + birdHitbox.height < height - groundHeight + 10;

            if (hitsPipeHorizontally && (hitsTopPipe || hitsBottomPipe)) {
                gameOver();
                return;
            }
        }
    }

    function update(frameUnit) {
        frameCount += frameUnit;

        const progress = getDifficultyProgress();
        pipeSpeed = basePipeSpeed + maxPipeSpeedBonus * progress;

        updateBird(frameUnit);
        updatePipes(frameUnit);
        checkCollision();
    }

    function gameOver() {
        if (isGameOver) {
            return;
        }

        isRunning = false;
        isGameOver = true;
        cancelAnimationFrame(animationId);

        statusValue.textContent = 'Проигрыш';

        if (score > bestScore) {
            bestScore = score;
            localStorage.setItem('flappyBestScore', String(bestScore));
            bestScoreValue.textContent = String(bestScore);
        }

        overlayMessage.classList.remove('d-none');
        overlayMessage.innerHTML = `
            <h2 class="h4 mb-2">Игра окончена</h2>
            <p class="mb-1 text-secondary">Ваш результат: <strong>${score}</strong></p>
            <p class="mb-0 text-secondary">Нажмите «Начать заново» или пробел для новой попытки.</p>
        `;

        draw();
    }

    function drawCloud(x, y, scale) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(scale, scale);

        ctx.beginPath();
        ctx.arc(0, 0, 18, 0, Math.PI * 2);
        ctx.arc(22, -10, 22, 0, Math.PI * 2);
        ctx.arc(48, 0, 18, 0, Math.PI * 2);
        ctx.arc(24, 8, 24, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    function drawBackground() {
        const sky = ctx.createLinearGradient(0, 0, 0, height);
        sky.addColorStop(0, '#87ceeb');
        sky.addColorStop(1, '#dff6ff');

        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, width, height);

        ctx.fillStyle = '#ffffff';
        drawCloud(120, 90, 1);
        drawCloud(340, 130, 0.9);
        drawCloud(620, 100, 1.1);
        drawCloud(800, 150, 0.8);
    }

    function drawPipes() {
        pipes.forEach((pipe) => {
            const bottomHeight = height - groundHeight - pipe.bottomY;

            ctx.fillStyle = '#16a34a';
            ctx.fillRect(pipe.x, 0, pipe.width, pipe.topHeight);
            ctx.fillRect(pipe.x, pipe.bottomY, pipe.width, bottomHeight);

            ctx.fillStyle = '#15803d';
            ctx.fillRect(pipe.x - 4, pipe.topHeight - 18, pipe.width + 8, 18);
            ctx.fillRect(pipe.x - 4, pipe.bottomY, pipe.width + 8, 18);
        });
    }

    function drawGround() {
        ctx.fillStyle = '#c08457';
        ctx.fillRect(0, height - groundHeight, width, groundHeight);

        ctx.fillStyle = '#65a30d';
        ctx.fillRect(0, height - groundHeight, width, 14);

        for (let i = 0; i < width; i += 32) {
            ctx.fillStyle = i % 64 === 0 ? '#d6a36c' : '#b97a49';
            ctx.fillRect(i, height - groundHeight + 16, 16, 10);
        }
    }

    function drawBird() {
        ctx.save();
        ctx.translate(bird.x + bird.width / 2, bird.y + bird.height / 2);
        ctx.rotate(bird.rotation);

        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.ellipse(0, 0, 17, 13, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.moveTo(12, -2);
        ctx.lineTo(24, 2);
        ctx.lineTo(12, 7);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(5, -5, 5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#111827';
        ctx.beginPath();
        ctx.arc(7, -5, 2, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#eab308';
        const wingOffset = Math.sin(frameCount * 0.2) * 3;
        ctx.beginPath();
        ctx.ellipse(-4, 4 + wingOffset, 8, 5, -0.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
    }

    function draw() {
        ctx.clearRect(0, 0, width, height);
        drawBackground();
        drawPipes();
        drawGround();
        drawBird();
    }

    function loop(timestamp) {
        if (!lastTimestamp) {
            lastTimestamp = timestamp;
        }

        const deltaTime = Math.min(timestamp - lastTimestamp, 32);
        lastTimestamp = timestamp;

        const frameUnit = deltaTime / (1000 / 60);

        update(frameUnit);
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
            flap();
            return;
        }

        flap();
    }

    document.addEventListener('keydown', handleAction);
    canvas.addEventListener('pointerdown', handleAction);
    restartButton.addEventListener('click', resetGame);

    resetGame();
});