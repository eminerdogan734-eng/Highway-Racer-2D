
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// HTML elemanları
const scoreElement = document.getElementById("score");
const bestElement = document.getElementById("best");
const bossStatusElement = document.getElementById("bossStatus");
const healthBar = document.getElementById("healthBar");
const healthText = document.getElementById("healthText");

const startScreen = document.getElementById("startScreen");
const pauseScreen = document.getElementById("pauseScreen");
const gameOverScreen = document.getElementById("gameOverScreen");

const startButton = document.getElementById("startButton");
const restartButton = document.getElementById("restartButton");
const pauseButton = document.getElementById("pauseButton");
const resumeButton = document.getElementById("resumeButton");
const pauseRestartButton = document.getElementById("pauseRestartButton");
const menuButton = document.getElementById("menuButton");
const gameOverMenuButton = document.getElementById("gameOverMenuButton");

const leftButton = document.getElementById("leftButton");
const rightButton = document.getElementById("rightButton");
const fireButton = document.getElementById("fireButton");

const soundToggle = document.getElementById("soundToggle");
const finalScoreElement = document.getElementById("finalScore");

// Oyun değişkenleri
let gameRunning = false;
let gamePaused = false;
let gameOver = false;
let animationId = null;

let score = 0;
let bestScore = Number(localStorage.getItem("highwayBest")) || 0;

let roadLineOffset = 0;
let enemyShootTimer = 0;
let fuelTimer = 0;
let spawnTimer = 0;
let lastTime = 0;

let playerBullets = [];
let enemyBullets = [];
let fuelPuddles = [];
let particles = [];

let leftPressed = false;
let rightPressed = false;
let firePressed = false;
let lastShot = 0;

let pointerActive = false;

bestElement.textContent = bestScore;

// Oyuncu aracı
const player = {
    x: 250,
    y: 570,
    width: 50,
    height: 90,
    speed: 340,
    health: 100,
    invulnerable: 0
};

// Kaçan hedef aracı
const boss = {
    x: 250,
    y: 125,
    width: 140,
    height: 105,
    speed: 105,
    direction: 1,
    tireHealth: [2, 2, 2, 2],
    shootTimer: 0
};

// Ses
let audioContext = null;

function playSound(frequency = 400, duration = 0.08) {
    if (!soundToggle.checked) return;

    try {
        audioContext = audioContext || new (
            window.AudioContext || window.webkitAudioContext
        )();

        if (audioContext.state === "suspended") {
            audioContext.resume();
        }

        const oscillator = audioContext.createOscillator();
        const gain = audioContext.createGain();

        oscillator.frequency.value = frequency;
        oscillator.type = "square";

        gain.gain.setValueAtTime(0.08, audioContext.currentTime);
        gain.gain.exponentialRampToValueAtTime(
            0.001,
            audioContext.currentTime + duration
        );

        oscillator.connect(gain);
        gain.connect(audioContext.destination);

        oscillator.start();
        oscillator.stop(audioContext.currentTime + duration);

    } catch (error) {
        console.log("Ses oynatılamadı:", error);
    }
}

// Arayüzü güncelle
function updateUI() {
    scoreElement.textContent = score;
    bestElement.textContent = bestScore;

    healthBar.style.width = player.health + "%";
    healthText.textContent = "%" + Math.ceil(player.health);

    if (player.health > 60) {
        healthBar.style.background = "#38d477";
    } else if (player.health > 30) {
        healthBar.style.background = "#ffb52e";
    } else {
        healthBar.style.background = "#ff4141";
    }

    const remaining = boss.tireHealth.filter(t => t > 0).length;

    if (remaining === 0) {
        bossStatusElement.textContent = "DURDURULDU";
        bossStatusElement.style.color = "#38d477";
    } else {
        bossStatusElement.textContent = remaining + " LASTİK";
        bossStatusElement.style.color = "#ff5757";
    }
}

// Oyunu sıfırla
function resetGame() {
    score = 0;

    player.x = 255;
    player.health = 100;
    player.invulnerable = 0;

    boss.x = 210;
    boss.direction = 1;
    boss.tireHealth = [2, 2, 2, 2];

    playerBullets = [];
    enemyBullets = [];
    fuelPuddles = [];
    particles = [];

    roadLineOffset = 0;
    enemyShootTimer = 0;
    fuelTimer = 0;
    spawnTimer = 0;
    lastShot = 0;

    updateUI();
}

// Oyunu başlat
function startGame() {
    resetGame();

    gameRunning = true;
    gamePaused = false;
    gameOver = false;

    startScreen.style.display = "none";
    pauseScreen.style.display = "none";
    gameOverScreen.style.display = "none";

    document.querySelector("#gameOverScreen h2").textContent =
        "TAKİP SONA ERDİ";

    if (animationId !== null) {
        cancelAnimationFrame(animationId);
    }

    lastTime = performance.now();
    animationId = requestAnimationFrame(gameLoop);
}

// Duraklat
function pauseGame() {
    if (!gameRunning || gameOver) return;

    gamePaused = true;
    pauseScreen.style.display = "flex";
}

// Devam et
function resumeGame() {
    if (!gameRunning || gameOver) return;

    gamePaused = false;
    pauseScreen.style.display = "none";

    lastTime = performance.now();
    animationId = requestAnimationFrame(gameLoop);
}

// Ana menüye dön
function returnToMenu() {
    gameRunning = false;
    gamePaused = false;
    gameOver = false;

    if (animationId !== null) {
        cancelAnimationFrame(animationId);
        animationId = null;
    }

    startScreen.style.display = "flex";
    pauseScreen.style.display = "none";
    gameOverScreen.style.display = "none";

    document.querySelector("#gameOverScreen h2").textContent =
        "TAKİP SONA ERDİ";
}

// Oyunu bitir
function endGame(won = false) {
    if (gameOver) return;

    gameOver = true;
    gameRunning = false;
    gamePaused = false;

    if (animationId !== null) {
        cancelAnimationFrame(animationId);
        animationId = null;
    }

    if (score > bestScore) {
        bestScore = score;
        localStorage.setItem("highwayBest", bestScore);
    }

    finalScoreElement.textContent = score;

    const title = document.querySelector("#gameOverScreen h2");

    if (won) {
        title.textContent = "HEDEF DURDURULDU!";
        playSound(700, 0.3);
    } else {
        title.textContent = "TAKİP SONA ERDİ";
    }

    updateUI();

    gameOverScreen.style.display = "flex";
}

// Lastik konumları
function getTirePositions() {
    return [
        { x: boss.x + 15, y: boss.y + 17, index: 0 },
        { x: boss.x + 125, y: boss.y + 17, index: 1 },
        { x: boss.x + 15, y: boss.y + 82, index: 2 },
        { x: boss.x + 125, y: boss.y + 82, index: 3 }
    ];
}

// Ateş et
function shoot() {
    if (!gameRunning || gamePaused || gameOver) return;

    const now = performance.now();

    if (now - lastShot < 260) return;

    lastShot = now;

    const tires = getTirePositions().filter(
        tire => boss.tireHealth[tire.index] > 0
    );

    if (tires.length === 0) return;

    // En yakın sağlam lastiği hedefle
    const startX = player.x + player.width / 2;
    const startY = player.y;

    tires.sort((a, b) => {
        const distanceA =
            Math.hypot(a.x - startX, a.y - startY);

        const distanceB =
            Math.hypot(b.x - startX, b.y - startY);

        return distanceA - distanceB;
    });

    const target = tires[0];

    const dx = target.x - startX;
    const dy = target.y - startY;
    const distance = Math.hypot(dx, dy);

    playerBullets.push({
        x: startX,
        y: startY,
        vx: (dx / distance) * 650,
        vy: (dy / distance) * 650,
        radius: 5
    });

    playSound(600, 0.05);
}

// Lastiğe hasar ver
function damageTire(index) {
    if (boss.tireHealth[index] <= 0) return;

    boss.tireHealth[index]--;

    score += 100;

    playSound(180, 0.15);

    const tires = getTirePositions();
    const tire = tires[index];

    for (let i = 0; i < 10; i++) {
        particles.push({
            x: tire.x,
            y: tire.y,
            vx: (Math.random() - 0.5) * 150,
            vy: (Math.random() - 0.5) * 150,
            life: 0.5
        });
    }

    updateUI();

    if (boss.tireHealth.every(t => t === 0)) {
        score += 1000;
        updateUI();
        endGame(true);
    }
}

// Oyuncuya ateş et
function enemyShoot() {
    const startX = boss.x + boss.width / 2;
    const startY = boss.y + boss.height;

    const dx = player.x + player.width / 2 - startX;
    const dy = player.y - startY;
    const distance = Math.hypot(dx, dy);

    enemyBullets.push({
        x: startX,
        y: startY,
        vx: (dx / distance) * 270,
        vy: (dy / distance) * 270,
        radius: 7
    });

    playSound(130, 0.07);
}

// Yakıt birikintisi oluştur
function createFuel() {
    fuelPuddles.push({
        x: 65 + Math.random() * 430,
        y: -40,
        width: 65,
        height: 35
    });
}

// Dikdörtgen çarpışması
function collision(a, b) {
    return (
        a.x < b.x + b.width &&
        a.x + a.width > b.x &&
        a.y < b.y + b.height &&
        a.y + a.height > b.y
    );
}

// Yol çiz
function drawRoad(deltaTime) {
    ctx.fillStyle = "#24713e";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = "#343a43";
    ctx.fillRect(45, 0, 470, canvas.height);

    ctx.fillStyle = "#e4e4e4";
    ctx.fillRect(53, 0, 4, canvas.height);
    ctx.fillRect(503, 0, 4, canvas.height);

    roadLineOffset += 300 * deltaTime;

    if (roadLineOffset >= 100) {
        roadLineOffset = 0;
    }

    ctx.fillStyle = "#f5f5f5";

    for (let y = -100; y < canvas.height; y += 100) {
        const lineY = y + roadLineOffset;

        ctx.fillRect(194, lineY, 5, 45);
        ctx.fillRect(360, lineY, 5, 45);
    }

    // Yol kenarı detayları
    ctx.fillStyle = "#d5d5d5";

    for (let y = 0; y < canvas.height; y += 60) {
        ctx.fillRect(30, y + roadLineOffset % 60, 8, 25);
        ctx.fillRect(522, y + roadLineOffset % 60, 8, 25);
    }
}

// Araba çizimi
function drawCar(x, y, width, height, color, isPlayer = false) {
    ctx.save();

    // Tekerlekler
    ctx.fillStyle = "#111111";

    ctx.fillRect(x - 5, y + 15, 10, 23);
    ctx.fillRect(x + width - 5, y + 15, 10, 23);

    ctx.fillRect(x - 5, y + height - 38, 10, 23);
    ctx.fillRect(x + width - 5, y + height - 38, 10, 23);

    // Araç gövdesi
    ctx.fillStyle = color;

    ctx.beginPath();
    ctx.roundRect(x, y, width, height, 12);
    ctx.fill();

    // Camlar
    ctx.fillStyle = "#182b3d";

    ctx.beginPath();
    ctx.roundRect(
        x + 7,
        y + 15,
        width - 14,
        height * 0.28,
        7
    );
    ctx.fill();

    ctx.beginPath();
    ctx.roundRect(
        x + 7,
        y + height - 35,
        width - 14,
        22,
        5
    );
    ctx.fill();

    // Farlar
    ctx.fillStyle = isPlayer ? "#fff1a3" : "#ffefb0";

    ctx.fillRect(x + 5, y + 4, 10, 5);
    ctx.fillRect(x + width - 15, y + 4, 10, 5);

    // Arka lambalar
    ctx.fillStyle = "#ff2222";

    ctx.fillRect(x + 5, y + height - 7, 10, 5);
    ctx.fillRect(x + width - 15, y + height - 7, 10, 5);

    // Oyuncu aracının ön cam detayları
    if (isPlayer) {
        ctx.fillStyle = "#a9d9ed";
        ctx.fillRect(x + 13, y + 19, width - 26, 3);
    }

    ctx.restore();
}

// Hedef aracını ve içindeki kadını çiz
function drawBoss() {
    drawCar(
        boss.x,
        boss.y,
        boss.width,
        boss.height,
        "#252b8c",
        false
    );

    // Kadının yüzü
    ctx.fillStyle = "#f1c29c";
    ctx.beginPath();
    ctx.arc(
        boss.x + boss.width / 2,
        boss.y + 34,
        10,
        0,
        Math.PI * 2
    );
    ctx.fill();

    // Saç
    ctx.fillStyle = "#4a241b";
    ctx.beginPath();
    ctx.arc(
        boss.x + boss.width / 2,
        boss.y + 29,
        11,
        Math.PI,
        Math.PI * 2
    );
    ctx.fill();

    // Kıyafet
    ctx.fillStyle = "#9c263a";
    ctx.fillRect(
        boss.x + boss.width / 2 - 9,
        boss.y + 44,
        18,
        13
    );

    // Lastikler
    const tires = getTirePositions();

    tires.forEach(tire => {
        ctx.fillStyle = boss.tireHealth[tire.index] > 0
            ? "#090909"
            : "#888888";

        ctx.beginPath();
        ctx.ellipse(
            tire.x,
            tire.y,
            9,
            15,
            0,
            0,
            Math.PI * 2
        );
        ctx.fill();

        if (boss.tireHealth[tire.index] > 0) {
            ctx.strokeStyle = "#777777";
            ctx.lineWidth = 2;
            ctx.stroke();
        }
    });
}

// Mermileri çiz
function drawBullets() {
    playerBullets.forEach(bullet => {
        ctx.fillStyle = "#ffe45c";
        ctx.beginPath();
        ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2);
        ctx.fill();
    });

    enemyBullets.forEach(bullet => {
        ctx.fillStyle = "#ff3939";
        ctx.beginPath();
        ctx.arc(bullet.x, bullet.y, bullet.radius, 0, Math.PI * 2);
        ctx.fill();
    });
}

// Yakıt birikintilerini çiz
function drawFuel() {
    fuelPuddles.forEach(fuel => {
        ctx.fillStyle = "rgba(15, 105, 180, 0.7)";

        ctx.beginPath();
        ctx.ellipse(
            fuel.x,
            fuel.y,
            fuel.width / 2,
            fuel.height / 2,
            0,
            0,
            Math.PI * 2
        );
        ctx.fill();

        ctx.strokeStyle = "#64c6ff";
        ctx.lineWidth = 2;
        ctx.stroke();
    });
}

// Parçacıkları çiz
function drawParticles() {
    particles.forEach(particle => {
        ctx.globalAlpha = Math.max(0, particle.life * 2);
        ctx.fillStyle = "#ffcb47";

        ctx.fillRect(
            particle.x,
            particle.y,
            5,
            5
        );
    });

    ctx.globalAlpha = 1;
}

// Oyun güncelleme
function update(deltaTime) {
    const dt = Math.min(deltaTime, 0.04);

    // Oyuncu hareketi
    if (leftPressed) {
        player.x -= player.speed * dt;
    }

    if (rightPressed) {
        player.x += player.speed * dt;
    }

    player.x = Math.max(
        60,
        Math.min(canvas.width - player.width - 60, player.x)
    );

    if (firePressed) {
        shoot();
    }

    // Hedef aracın hareketi
    boss.x += boss.speed * boss.direction * dt;

    if (boss.x > 350) {
        boss.direction = -1;
    }

    if (boss.x < 70) {
        boss.direction = 1;
    }

    // Hedefin ateş etmesi
    enemyShootTimer += dt;

    if (enemyShootTimer > 1.5) {
        enemyShoot();
        enemyShootTimer = 0;
    }

    // Yakıt dökmesi
    fuelTimer += dt;

    if (fuelTimer > 4) {
        createFuel();
        fuelTimer = 0;
    }

    // Oyuncu mermileri
    playerBullets.forEach(bullet => {
        bullet.x += bullet.vx * dt;
        bullet.y += bullet.vy * dt;

        const tires = getTirePositions();

        tires.forEach(tire => {
            if (boss.tireHealth[tire.index] <= 0) return;

            const hit =
                Math.abs(bullet.x - tire.x) < 13 &&
                Math.abs(bullet.y - tire.y) < 18;

            if (hit && !bullet.hit) {
                bullet.hit = true;
                damageTire(tire.index);
            }
        });
    });

    playerBullets = playerBullets.filter(
        bullet =>
            bullet.y > -30 &&
            bullet.x > -30 &&
            bullet.x < canvas.width + 30 &&
            !bullet.hit
    );

    // Düşman mermileri
    enemyBullets.forEach(bullet => {
        bullet.x += bullet.vx * dt;
        bullet.y += bullet.vy * dt;

        const bulletBox = {
            x: bullet.x - 6,
            y: bullet.y - 6,
            width: 12,
            height: 12
        };

        if (
            collision(bulletBox, player) &&
            player.invulnerable <= 0
        ) {
            player.health -= 12;
            player.invulnerable = 0.5;
            bullet.hit = true;

            playSound(90, 0.2);
            updateUI();
        }
    });

    enemyBullets = enemyBullets.filter(
        bullet =>
            bullet.y < canvas.height + 30 &&
            bullet.x > -30 &&
            bullet.x < canvas.width + 30 &&
            !bullet.hit
    );

    // Yakıt birikintileri
    fuelPuddles.forEach(fuel => {
        fuel.y += 180 * dt;

        if (
            collision(fuel, player) &&
            player.invulnerable <= 0
        ) {
            player.health -= 8;
            player.invulnerable = 0.7;

            player.x += Math.random() > 0.5 ? 25 : -25;

            fuel.hit = true;

            playSound(100, 0.15);
            updateUI();
        }
    });

    fuelPuddles = fuelPuddles.filter(
        fuel => fuel.y < canvas.height + 50 && !fuel.hit
    );

    // Parçacıklar
    particles.forEach(particle => {
        particle.x += particle.vx * dt;
        particle.y += particle.vy * dt;
        particle.life -= dt;
    });

    particles = particles.filter(
        particle => particle.life > 0
    );

    // Hasar süresi
    if (player.invulnerable > 0) {
        player.invulnerable -= dt;
    }

    // Skor
    score += Math.floor(dt * 10);

    updateUI();

    if (player.health <= 0) {
        player.health = 0;
        updateUI();
        endGame(false);
    }
}

// Ekrana çiz
function draw(deltaTime) {
    drawRoad(deltaTime);

    drawFuel();

    drawBoss();

    // Hasar alınca oyuncu aracı yanıp söner
    if (
        player.invulnerable <= 0 ||
        Math.floor(performance.now() / 100) % 2 === 0
    ) {
        drawCar(
            player.x,
            player.y,
            player.width,
            player.height,
            "#e7353f",
            true
        );
    }

    drawBullets();
    drawParticles();
}

// Ana oyun döngüsü
function gameLoop(timestamp) {
    if (!gameRunning || gamePaused || gameOver) {
        animationId = null;
        return;
    }

    const deltaTime = (timestamp - lastTime) / 1000;
    lastTime = timestamp;

    update(deltaTime);

    if (!gameRunning || gameOver) {
        animationId = null;
        return;
    }

    draw(deltaTime);

    animationId = requestAnimationFrame(gameLoop);
}

// Klavye kontrolleri
document.addEventListener("keydown", event => {
    if (
        ["ArrowLeft", "ArrowRight", "Space"].includes(event.code)
    ) {
        event.preventDefault();
    }

    if (event.code === "ArrowLeft" || event.code === "KeyA") {
        leftPressed = true;
    }

    if (event.code === "ArrowRight" || event.code === "KeyD") {
        rightPressed = true;
    }

    if (event.code === "Space") {
        firePressed = true;
        shoot();
    }

    if (event.code === "Escape") {
        if (gameRunning && !gamePaused) {
            pauseGame();
        } else if (gameRunning && gamePaused) {
            resumeGame();
        }
    }
});

document.addEventListener("keyup", event => {
    if (event.code === "ArrowLeft" || event.code === "KeyA") {
        leftPressed = false;
    }

    if (event.code === "ArrowRight" || event.code === "KeyD") {
        rightPressed = false;
    }

    if (event.code === "Space") {
        firePressed = false;
    }
});

// Fare ve dokunmatik kontroller
leftButton.addEventListener("pointerdown", event => {
    event.preventDefault();
    leftPressed = true;
});

rightButton.addEventListener("pointerdown", event => {
    event.preventDefault();
    rightPressed = true;
});

function releaseMovement() {
    leftPressed = false;
    rightPressed = false;
}

document.addEventListener("pointerup", releaseMovement);
document.addEventListener("pointercancel", releaseMovement);

fireButton.addEventListener("pointerdown", event => {
    event.preventDefault();
    firePressed = true;
    shoot();
});

fireButton.addEventListener("pointerup", () => {
    firePressed = false;
});

fireButton.addEventListener("pointercancel", () => {
    firePressed = false;
});

fireButton.addEventListener("pointerleave", () => {
    firePressed = false;
});

// Canvas üzerinde sürükleyerek hareket
canvas.addEventListener("pointerdown", event => {
    if (!gameRunning || gamePaused) return;

    pointerActive = true;
    movePlayerWithPointer(event);
});

canvas.addEventListener("pointermove", event => {
    if (!pointerActive) return;

    movePlayerWithPointer(event);
});

document.addEventListener("pointerup", () => {
    pointerActive = false;
});

function movePlayerWithPointer(event) {
    const rect = canvas.getBoundingClientRect();

    const scaleX = canvas.width / rect.width;

    const pointerX = (event.clientX - rect.left) * scaleX;

    player.x = pointerX - player.width / 2;

    player.x = Math.max(
        60,
        Math.min(canvas.width - player.width - 60, player.x)
    );
}

// Buton bağlantıları
startButton.addEventListener("click", startGame);

restartButton.addEventListener("click", startGame);

pauseRestartButton.addEventListener("click", startGame);

pauseButton.addEventListener("click", pauseGame);

resumeButton.addEventListener("click", resumeGame);

menuButton.addEventListener("click", returnToMenu);

gameOverMenuButton.addEventListener("click", returnToMenu);

// İlk ekranı hazırla
startScreen.style.display = "flex";
pauseScreen.style.display = "none";
gameOverScreen.style.display = "none";

updateUI();

// İlk görüntüyü çiz
draw(0);
