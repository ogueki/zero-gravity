// ============================================
// Zero Gravity - 無重力物理エンジン
// Matter.js を使用した物理シミュレーション
// ============================================

// Matter.js モジュール
const { Engine, Render, Runner, Bodies, Body, Composite, Mouse, MouseConstraint, Events } = Matter;

// グローバル変数
let engine;
let world;
let runner;
let bodies = [];
let originalPositions = [];
let gravityEnabled = false;
let mouseConstraint;

// 星空の背景を描画
function initStarField() {
    const canvas = document.getElementById('stars-canvas');
    const ctx = canvas.getContext('2d');
    
    function resizeCanvas() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }
    
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    
    // 星のデータ
    const stars = [];
    const numStars = 200;
    
    for (let i = 0; i < numStars; i++) {
        stars.push({
            x: Math.random() * canvas.width,
            y: Math.random() * canvas.height,
            radius: Math.random() * 2 + 0.5,
            opacity: Math.random(),
            twinkleSpeed: Math.random() * 0.02 + 0.01,
            twinkleDirection: 1
        });
    }
    
    // 流れ星
    let shootingStars = [];
    
    function createShootingStar() {
        if (Math.random() < 0.02) { // 2%の確率で流れ星
            shootingStars.push({
                x: Math.random() * canvas.width,
                y: 0,
                length: Math.random() * 80 + 50,
                speed: Math.random() * 15 + 10,
                opacity: 1
            });
        }
    }
    
    function animate() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        // 星を描画
        stars.forEach(star => {
            // 瞬き効果
            star.opacity += star.twinkleSpeed * star.twinkleDirection;
            if (star.opacity >= 1 || star.opacity <= 0.3) {
                star.twinkleDirection *= -1;
            }
            
            ctx.beginPath();
            ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255, 255, 255, ${star.opacity})`;
            ctx.fill();
            
            // グロー効果
            if (star.radius > 1.5) {
                ctx.beginPath();
                ctx.arc(star.x, star.y, star.radius * 3, 0, Math.PI * 2);
                const gradient = ctx.createRadialGradient(
                    star.x, star.y, 0,
                    star.x, star.y, star.radius * 3
                );
                gradient.addColorStop(0, `rgba(255, 255, 255, ${star.opacity * 0.3})`);
                gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
                ctx.fillStyle = gradient;
                ctx.fill();
            }
        });
        
        // 流れ星を描画
        createShootingStar();
        shootingStars = shootingStars.filter(shooting => {
            shooting.x += shooting.speed;
            shooting.y += shooting.speed * 0.7;
            shooting.opacity -= 0.02;
            
            if (shooting.opacity > 0) {
                ctx.beginPath();
                ctx.moveTo(shooting.x, shooting.y);
                ctx.lineTo(shooting.x - shooting.length, shooting.y - shooting.length * 0.7);
                
                const gradient = ctx.createLinearGradient(
                    shooting.x, shooting.y,
                    shooting.x - shooting.length, shooting.y - shooting.length * 0.7
                );
                gradient.addColorStop(0, `rgba(255, 255, 255, ${shooting.opacity})`);
                gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');
                
                ctx.strokeStyle = gradient;
                ctx.lineWidth = 2;
                ctx.stroke();
                return true;
            }
            return false;
        });
        
        requestAnimationFrame(animate);
    }
    
    animate();
}

// 物理エンジンの初期化
function initPhysics() {
    // エンジン作成
    engine = Engine.create();
    world = engine.world;
    
    // 無重力状態
    engine.world.gravity.y = 0;
    engine.world.gravity.x = 0;
    
    // 壁を作成（画面の境界）
    const wallThickness = 50;
    const walls = [
        // 上
        Bodies.rectangle(window.innerWidth / 2, -wallThickness / 2, window.innerWidth, wallThickness, { isStatic: true, render: { visible: false } }),
        // 下
        Bodies.rectangle(window.innerWidth / 2, window.innerHeight + wallThickness / 2, window.innerWidth, wallThickness, { isStatic: true, render: { visible: false } }),
        // 左
        Bodies.rectangle(-wallThickness / 2, window.innerHeight / 2, wallThickness, window.innerHeight, { isStatic: true, render: { visible: false } }),
        // 右
        Bodies.rectangle(window.innerWidth + wallThickness / 2, window.innerHeight / 2, wallThickness, window.innerHeight, { isStatic: true, render: { visible: false } })
    ];
    
    Composite.add(world, walls);
    
    // DOM要素を物理ボディに変換
    const elements = document.querySelectorAll('.physics-element');
    
    elements.forEach((element, index) => {
        const rect = element.getBoundingClientRect();
        const x = rect.left + rect.width / 2;
        const y = rect.top + rect.height / 2;
        
        // 元の位置を保存
        originalPositions.push({ x, y, element });
        
        // 物理ボディを作成
        const body = Bodies.rectangle(x, y, rect.width, rect.height, {
            friction: 0.1,
            frictionAir: 0.02,
            restitution: 0.6,
            render: { visible: false }
        });
        
        // ランダムな初速度を与える（無重力で漂う効果）
        Body.setVelocity(body, {
            x: (Math.random() - 0.5) * 2,
            y: (Math.random() - 0.5) * 2
        });
        
        // 少し回転を加える
        Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.02);
        
        body.element = element;
        bodies.push(body);
        Composite.add(world, body);
    });
    
    // マウス操作の設定
    const mouse = Mouse.create(document.body);
    mouseConstraint = MouseConstraint.create(engine, {
        mouse: mouse,
        constraint: {
            stiffness: 0.2,
            render: { visible: false }
        }
    });
    
    // タッチイベント対応
    mouse.element.removeEventListener('mousewheel', mouse.mousewheel);
    mouse.element.removeEventListener('DOMMouseScroll', mouse.mousewheel);
    
    Composite.add(world, mouseConstraint);
    
    // ドラッグ中のスタイル変更
    Events.on(mouseConstraint, 'startdrag', (e) => {
        if (e.body && e.body.element) {
            e.body.element.style.zIndex = '100';
            e.body.element.style.filter = 'brightness(1.2)';
        }
    });
    
    Events.on(mouseConstraint, 'enddrag', (e) => {
        if (e.body && e.body.element) {
            e.body.element.style.zIndex = '';
            e.body.element.style.filter = '';
        }
    });
    
    // エンジン実行
    runner = Runner.create();
    Runner.run(runner, engine);
    
    // 描画ループ
    function updatePositions() {
        bodies.forEach(body => {
            const element = body.element;
            if (element) {
                const rect = element.getBoundingClientRect();
                element.style.left = `${body.position.x - rect.width / 2}px`;
                element.style.top = `${body.position.y - rect.height / 2}px`;
                element.style.transform = `rotate(${body.angle}rad)`;
            }
        });
        requestAnimationFrame(updatePositions);
    }
    
    updatePositions();
}

// リセット機能
function resetPositions() {
    originalPositions.forEach((pos, index) => {
        const body = bodies[index];
        Body.setPosition(body, { x: pos.x, y: pos.y });
        Body.setVelocity(body, { x: 0, y: 0 });
        Body.setAngle(body, 0);
        Body.setAngularVelocity(body, 0);
        
        // 無重力モードなら少し漂わせる
        if (!gravityEnabled) {
            setTimeout(() => {
                Body.setVelocity(body, {
                    x: (Math.random() - 0.5) * 2,
                    y: (Math.random() - 0.5) * 2
                });
                Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.02);
            }, 100);
        }
    });
}

// 重力切り替え
function toggleGravity() {
    gravityEnabled = !gravityEnabled;
    
    if (gravityEnabled) {
        engine.world.gravity.y = 1;
        engine.world.gravity.x = 0;
        document.getElementById('gravity-btn').textContent = '🚀 無重力ON';
        document.getElementById('gravity-btn').classList.add('active');
    } else {
        engine.world.gravity.y = 0;
        engine.world.gravity.x = 0;
        document.getElementById('gravity-btn').textContent = '⬇️ 重力ON';
        document.getElementById('gravity-btn').classList.remove('active');
        
        // 無重力に戻ったら少し漂わせる
        bodies.forEach(body => {
            Body.setVelocity(body, {
                x: (Math.random() - 0.5) * 3,
                y: (Math.random() - 0.5) * 3
            });
            Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.03);
        });
    }
}

// 爆発エフェクト
function explode() {
    const centerX = window.innerWidth / 2;
    const centerY = window.innerHeight / 2;
    
    bodies.forEach(body => {
        const dx = body.position.x - centerX;
        const dy = body.position.y - centerY;
        const distance = Math.sqrt(dx * dx + dy * dy) || 1;
        const force = 0.15;
        
        Body.setVelocity(body, {
            x: (dx / distance) * force * 50,
            y: (dy / distance) * force * 50
        });
        
        Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.3);
    });
    
    // 視覚的なエフェクト
    const flash = document.createElement('div');
    flash.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: radial-gradient(circle at center, rgba(255,255,255,0.5), transparent);
        pointer-events: none;
        z-index: 9999;
        animation: flash 0.3s ease-out forwards;
    `;
    document.body.appendChild(flash);
    
    const style = document.createElement('style');
    style.textContent = `
        @keyframes flash {
            from { opacity: 1; }
            to { opacity: 0; }
        }
    `;
    document.head.appendChild(style);
    
    setTimeout(() => {
        flash.remove();
        style.remove();
    }, 300);
}

// ウィンドウリサイズ対応
function handleResize() {
    // 壁の位置を更新
    const walls = Composite.allBodies(world).filter(b => b.isStatic);
    walls.forEach(wall => Composite.remove(world, wall));
    
    const wallThickness = 50;
    const newWalls = [
        Bodies.rectangle(window.innerWidth / 2, -wallThickness / 2, window.innerWidth, wallThickness, { isStatic: true }),
        Bodies.rectangle(window.innerWidth / 2, window.innerHeight + wallThickness / 2, window.innerWidth, wallThickness, { isStatic: true }),
        Bodies.rectangle(-wallThickness / 2, window.innerHeight / 2, wallThickness, window.innerHeight, { isStatic: true }),
        Bodies.rectangle(window.innerWidth + wallThickness / 2, window.innerHeight / 2, wallThickness, window.innerHeight, { isStatic: true })
    ];
    
    Composite.add(world, newWalls);
}

// 初期化
document.addEventListener('DOMContentLoaded', () => {
    initStarField();
    initPhysics();
    
    // コントロールボタンのイベント
    document.getElementById('reset-btn').addEventListener('click', resetPositions);
    document.getElementById('gravity-btn').addEventListener('click', toggleGravity);
    document.getElementById('explode-btn').addEventListener('click', explode);
    
    // ウィンドウリサイズ
    window.addEventListener('resize', handleResize);
    
    // 検索ボタンのイベント（ジョーク機能）
    document.getElementById('btn-search').addEventListener('click', () => {
        explode();
    });
    
    document.getElementById('btn-lucky').addEventListener('click', () => {
        // ランダムな方向に全てを飛ばす
        bodies.forEach(body => {
            Body.setVelocity(body, {
                x: (Math.random() - 0.5) * 30,
                y: (Math.random() - 0.5) * 30
            });
            Body.setAngularVelocity(body, (Math.random() - 0.5) * 0.5);
        });
    });
    
    // 検索入力でエンターキー
    document.getElementById('search-input').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            explode();
        }
    });
});
