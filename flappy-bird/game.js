// Retro Flappy Bird Game

// Canvas setup
const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
canvas.width = 320;
canvas.height = 480;

// Game variables
let score = 0;
let highScore = localStorage.getItem('flappyHighScore') || 0;
let frames = 0;
let gameSpeed = 2;
const gravity = 0.5;
let gameState = 'start'; // start, playing, gameOver

// DOM elements
const scoreElement = document.getElementById('score');
const highScoreElement = document.getElementById('highScore');
const startMessage = document.getElementById('start-message');
const restartButton = document.getElementById('restart-button');

// Update high score display
highScoreElement.textContent = highScore;

// Bird object
const bird = {
    x: 50,
    y: canvas.height / 2 - 10,
    width: 34,
    height: 24,
    velocity: 0,
    jumpStrength: -8,
    
    // Draw the bird
    draw: function() {
        ctx.fillStyle = '#ffcc00'; // Yellow body
        ctx.fillRect(this.x, this.y, this.width, this.height);
        
        // Eye
        ctx.fillStyle = 'white';
        ctx.fillRect(this.x + 24, this.y + 6, 6, 6);
        ctx.fillStyle = 'black';
        ctx.fillRect(this.x + 26, this.y + 8, 3, 3);
        
        // Beak
        ctx.fillStyle = '#ff6600'; // Orange beak
        ctx.fillRect(this.x + 30, this.y + 12, 8, 6);
        
        // Wing
        ctx.fillStyle = '#ff9900';
        if (frames % 15 < 8) { // Flapping animation
            ctx.fillRect(this.x, this.y + 16, 12, 8);
        } else {
            ctx.fillRect(this.x, this.y + 14, 12, 8);
        }
    },
    
    // Update bird position
    update: function() {
        if (gameState === 'playing') {
            this.velocity += gravity;
            this.y += this.velocity;
            
            // Floor collision
            if (this.y + this.height >= canvas.height - 90) {
                this.y = canvas.height - 90 - this.height;
                gameOver();
            }
            
            // Ceiling collision
            if (this.y <= 0) {
                this.y = 0;
                this.velocity = 0;
            }
        }
    },
    
    // Make the bird jump
    jump: function() {
        if (gameState === 'playing') {
            this.velocity = this.jumpStrength;
        }
    },
    
    // Reset bird position
    reset: function() {
        this.y = canvas.height / 2 - 10;
        this.velocity = 0;
    }
};

// Pipes array
const pipes = {
    position: [],
    gap: 130,
    minHeight: 50,
    maxHeight: 270,
    width: 52,
    
    // Draw all pipes
    draw: function() {
        ctx.fillStyle = '#75CF5D'; // Green pipes
        
        for (let i = 0; i < this.position.length; i++) {
            let p = this.position[i];
            
            // Top pipe
            ctx.fillRect(p.x, 0, this.width, p.topHeight);
            
            // Pipe cap (top)
            ctx.fillStyle = '#558B44';
            ctx.fillRect(p.x - 2, p.topHeight - 10, this.width + 4, 10);
            ctx.fillStyle = '#75CF5D';
            
            // Bottom pipe
            ctx.fillRect(p.x, p.topHeight + this.gap, this.width, canvas.height - (p.topHeight + this.gap));
            
            // Pipe cap (bottom)
            ctx.fillStyle = '#558B44';
            ctx.fillRect(p.x - 2, p.topHeight + this.gap, this.width + 4, 10);
            ctx.fillStyle = '#75CF5D';
        }
    },
    
    // Update pipes position
    update: function() {
        if (gameState !== 'playing') return;
        
        // Add new pipe every 100 frames
        if (frames % 100 === 0) {
            const topHeight = Math.floor(Math.random() * (this.maxHeight - this.minHeight + 1)) + this.minHeight;
            this.position.push({
                x: canvas.width,
                topHeight: topHeight,
                passed: false
            });
        }
        
        // Move pipes and check if bird passed them
        for (let i = 0; i < this.position.length; i++) {
            let p = this.position[i];
            p.x -= gameSpeed;
            
            // Check if bird passed the pipe
            if (!p.passed && p.x + this.width < bird.x) {
                score++;
                scoreElement.textContent = score;
                p.passed = true;
                
                // Increase game speed slightly every 5 points
                if (score % 5 === 0 && score > 0) {
                    gameSpeed += 0.2;
                }
            }
            
            // Check collision with pipes
            if (
                bird.x + bird.width > p.x && 
                bird.x < p.x + this.width && 
                (bird.y < p.topHeight || bird.y + bird.height > p.topHeight + this.gap)
            ) {
                gameOver();
            }
            
            // Remove pipes that are off screen
            if (p.x + this.width <= 0) {
                this.position.shift();
            }
        }
    },
    
    // Reset pipes array
    reset: function() {
        this.position = [];
    }
};

// Draw the ground
function drawGround() {
    ctx.fillStyle = '#DED895'; // Sandy color
    ctx.fillRect(0, canvas.height - 90, canvas.width, 90);
    
    // Ground pattern
    ctx.fillStyle = '#C0B873';
    for (let i = 0; i < canvas.width; i += 14) {
        ctx.fillRect(i, canvas.height - 90, 7, 7);
    }
}

// Draw the background
function drawBackground() {
    // Sky
    ctx.fillStyle = '#70C5CE';
    ctx.fillRect(0, 0, canvas.width, canvas.height - 90);
    
    // Clouds
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    let cloudPositions = [
        {x: 30, y: 60, w: 60, h: 20},
        {x: 130, y: 100, w: 70, h: 25},
        {x: 250, y: 40, w: 50, h: 15}
    ];
    
    for (let cloud of cloudPositions) {
        ctx.fillRect(cloud.x, cloud.y, cloud.w, cloud.h);
    }
}

// Game over function
function gameOver() {
    gameState = 'gameOver';
    startMessage.textContent = 'Game Over!';
    startMessage.classList.remove('hidden');
    restartButton.classList.remove('hidden');
    
    // Update high score
    if (score > highScore) {
        highScore = score;
        localStorage.setItem('flappyHighScore', highScore);
        highScoreElement.textContent = highScore;
    }
}

// Start game function
function startGame() {
    gameState = 'playing';
    score = 0;
    gameSpeed = 2;
    scoreElement.textContent = score;
    bird.reset();
    pipes.reset();
    startMessage.classList.add('hidden');
    restartButton.classList.add('hidden');
}

// Game loop
function gameLoop() {
    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    
    // Draw background elements
    drawBackground();
    
    // Update and draw pipes
    pipes.update();
    pipes.draw();
    
    // Draw ground
    drawGround();
    
    // Update and draw bird
    bird.update();
    bird.draw();
    
    // Increment frame counter
    frames++;
    
    // Request next animation frame
    requestAnimationFrame(gameLoop);
}

// Event listeners
document.addEventListener('keydown', function(e) {
    // Space bar to jump or start game
    if (e.code === 'Space') {
        if (gameState === 'start') {
            startGame();
        } else if (gameState === 'playing') {
            bird.jump();
        } else if (gameState === 'gameOver') {
            startGame();
        }
    }
});

// Touch/click events for mobile
canvas.addEventListener('click', function() {
    if (gameState === 'start') {
        startGame();
    } else if (gameState === 'playing') {
        bird.jump();
    } else if (gameState === 'gameOver') {
        startGame();
    }
});

// Restart button
restartButton.addEventListener('click', function() {
    startGame();
});

// Start the game loop
gameLoop();
