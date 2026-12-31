// ===== APP STATE =====
const state = {
    running: false,
    results: { cpu: null, memory: null, gpu: null, storage: null },
    history: JSON.parse(localStorage.getItem('benchmark_history') || '[]'),
};

// ===== DOM ELEMENTS =====
const $ = id => document.getElementById(id);
const progressBar = $('progressBar');
const statusText = $('statusText');
const resultsGrid = $('resultsGrid');
const totalScoreSection = $('totalScoreSection');
const scoreProgress = $('scoreProgress');
const scoreValue = $('scoreValue');
const scoreGrade = $('scoreGrade');
const comparisonSection = $('comparisonSection');
const comparisonBars = $('comparisonBars');
const historySection = $('historySection');

// ===== DETECT & DISPLAY SPECS =====
function displaySpecs() {
    const info = getSystemInfo();
    const grid = $('specsGrid');
    grid.innerHTML = `
        <div class="spec-item">
            <div class="spec-label">Процессор</div>
            <div class="spec-value">${info.cores} ядер / ${info.platform}</div>
        </div>
        <div class="spec-item">
            <div class="spec-label">Память</div>
            <div class="spec-value">${info.memory !== '—' ? info.memory + ' ГБ (approx)' : 'Неизвестно'}</div>
        </div>
        <div class="spec-item">
            <div class="spec-label">Экран</div>
            <div class="spec-value">${info.screenRes} (@${info.pixelRatio})</div>
        </div>
        <div class="spec-item">
            <div class="spec-label">Браузер</div>
            <div class="spec-value">${info.browser}</div>
        </div>
        <div class="spec-item">
            <div class="spec-label">Графика (GPU)</div>
            <div class="spec-value" style="font-size:0.85rem">${info.gpu.substring(0, 40)}${info.gpu.length > 40 ? '…' : ''}</div>
        </div>
        <div class="spec-item">
            <div class="spec-label">Язык / Часовой пояс</div>
            <div class="spec-value">${Intl.DateTimeFormat().resolvedOptions().timeZone.split('/').pop()}</div>
        </div>
    `;
}

// ===== UPDATE PROGRESS =====
function setProgress(pct, text) {
    progressBar.style.width = pct + '%';
    statusText.textContent = text;
}

// ===== CREATE RESULT CARD =====
function createCard(icon, title, scoreClass, detailColor) {
    const card = document.createElement('div');
    card.className = 'result-card';
    card.innerHTML = `
        <div class="result-icon">${icon}</div>
        <div class="result-title">${title}</div>
        <div class="result-score ${scoreClass}">—</div>
        <div class="result-detail" style="color:${detailColor}"></div>
    `;
    return card;
}

function showResults() {
    resultsGrid.innerHTML = '';

    const tests = [
        { key: 'cpu', icon: '🖥️', title: 'Процессор (CPU)', cls: 'score-cpu' },
        { key: 'memory', icon: '💾', title: 'Память', cls: 'score-memory' },
        { key: 'gpu', icon: '🎮', title: 'Графика (GPU)', cls: 'score-gpu' },
        { key: 'storage', icon: '💿', title: 'Хранилище', cls: 'score-storage' },
    ];

    for (const t of tests) {
        const r = state.results[t.key];
        if (!r) continue;

        const card = createCard(t.icon, t.title, t.cls);
        card.querySelector('.result-score').textContent = r.score.toLocaleString();
        card.querySelector('.result-detail').textContent = r.detail;

        resultsGrid.appendChild(card);

        // Animate in
        setTimeout(() => card.classList.add('show'), 100);
    }
}

// ===== TOTAL SCORE & GRADE =====
function calcTotalScore() {
    const vals = Object.values(state.results).map(r => r.score);
    return Math.round(vals.reduce((a, b) => a + b, 0) / vals.length * 1.2);
}

function getGrade(score) {
    if (score >= 8500) return { text: 'Отлично! 💪', color: '#10b981' };
    if (score >= 6000) return { text: 'Хорошо! 👍', color: '#3b82f6' };
    if (score >= 4000) return { text: 'Средне 😐', color: '#f59e0b' };
    return { text: 'Ниже среднего 💤', color: '#ef4444' };
}

function showTotalScore() {
    const total = calcTotalScore();
    const grade = getGrade(total);
    const maxScore = 10000;
    const pct = total / maxScore;
    const circumference = 565.48;

    totalScoreSection.style.display = 'block';
    scoreValue.textContent = total.toLocaleString();
    scoreGrade.textContent = grade.text;

    // Color the ring
    const colorMap = {
        '10b981': '#10b981',
        '3b82f6': '#3b82f6',
        'f59e0b': '#f59e0b',
        'ef4444': '#ef4444',
    };
    const hexColor = grade.color.replace('#', '');

    scoreProgress.style.stroke = `url(#scoreGradient)`;
    scoreProgress.style.strokeDashoffset = circumference - (circumference * pct);

    // Add gradient to SVG
    let defs = scoreProgress.closest('svg').querySelector('defs');
    if (!defs) {
        defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
        scoreProgress.closest('svg').insertBefore(defs, scoreProgress);
    }
    defs.innerHTML = `<linearGradient id="scoreGradient" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#3b82f6"/>
        <stop offset="50%" stop-color="#06b6d4"/>
        <stop offset="100%" stop-color="${grade.color}"/>
    </linearGradient>`;

    // Animate number
    animateNumber(scoreValue, 0, total, 1500);
}

function animateNumber(el, from, to, duration) {
    const start = performance.now();
    function tick(now) {
        const pct = Math.min((now - start) / duration, 1);
        const eased = 1 - Math.pow(1 - pct, 3); // ease-out cubic
        el.textContent = Math.round(from + (to - from) * eased).toLocaleString();
        if (pct < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
}

// ===== COMPARISON BARS (vs averages) =====
function showComparison() {
    comparisonSection.style.display = 'block';
    const results = state.results;
    // Benchmark "averages" from a database of typical PC scores
    const benchmarks = [
        { label: 'Мобильный телефон', key: 'cpu', avg: 800 },
        { label: 'Бюджетный ноутбук', key: 'cpu', avg: 2500 },
        { label: 'Средний ПК', key: 'cpu', avg: 5000 },
        { label: 'Мощный ПК', key: 'cpu', avg: 8000 },
        { label: 'Флагман (ваш результат)', key: 'cpu', val: results.cpu?.score || 0 },
    ];

    const maxScore = Math.max(...benchmarks.map(b => b.val || b.avg));
    let html = '';
    for (const b of benchmarks) {
        const score = b.val !== undefined ? b.val : b.avg;
        const pct = Math.min((score / maxScore) * 100, 100);
        const isYou = b.key === 'cpu' && b.val !== undefined;
        html += `
            <div class="comp-row">
                <span class="comp-label">${b.label}</span>
                <div class="comp-bar-bg">
                    <div class="comp-bar-fill ${isYou ? 'you' : 'other'}" style="width:${pct}%">
                        ${score.toLocaleString()}
                    </div>
                </div>
            </div>
        `;
    }
    comparisonBars.innerHTML = html;

    // Animate bars
    setTimeout(() => {
        comparisonBars.querySelectorAll('.comp-bar-fill').forEach(bar => {
            bar.style.width = bar.style.width; // force reflow for transition
        });
    }, 100);
}

// ===== HISTORY =====
function showHistory() {
    if (state.history.length === 0) return;
    historySection.style.display = 'block';
    let html = '';
    const items = state.history.slice(-5).reverse();
    for (const h of items) {
        html += `
            <div class="history-item">
                <span class="history-date">${h.date}</span>
                <span style="color:var(--accent-blue)">🖥️ ${h.cpu}</span>
                <span style="color:var(--accent-green)">💾 ${h.memory}</span>
                <span style="color:var(--accent-purple)">🎮 ${h.gpu}</span>
                <span style="color:var(--accent-orange)">💿 ${h.storage}</span>
                <span class="history-total">${h.total}</span>
            </div>
        `;
    }
    $('historyList').innerHTML = html;
}

function saveHistory() {
    const entry = {
        date: new Date().toLocaleString('ru-RU'),
        cpu: state.results.cpu.score.toLocaleString(),
        memory: state.results.memory.score.toLocaleString(),
        gpu: state.results.gpu.score.toLocaleString(),
        storage: state.results.storage.score.toLocaleString(),
        total: calcTotalScore().toLocaleString(),
    };
    state.history.push(entry);
    if (state.history.length > 20) state.history.shift();
    localStorage.setItem('benchmark_history', JSON.stringify(state.history));
}

// ===== MAIN BENCHMARK RUNNER =====
async function runBenchmarks() {
    if (state.running) return;
    state.running = true;
    state.results = {};

    $('startBtn').style.display = 'none';
    $('resetBtn').style.display = 'none';
    totalScoreSection.style.display = 'none';
    comparisonSection.style.display = 'none';
    resultsGrid.innerHTML = '';

    setProgress(0, 'Инициализация тестов...');
    await sleep(500);

    // 1. CPU
    setProgress(5, 'Тест процессора — вычисление простых чисел...');
    state.results.cpu = await benchCPU();
    setProgress(30, `Процессор готов! ${state.results.cpu.detail}`);
    showResults();

    await sleep(800);

    // 2. Memory
    setProgress(35, 'Тест памяти — чтение/запись...');
    state.results.memory = await benchMemory();
    setProgress(55, `Память готова! ${state.results.memory.detail}`);
    showResults();

    await sleep(800);

    // 3. GPU
    setProgress(60, 'Тест графики — WebGL/Canvas рендеринг...');
    state.results.gpu = await benchGPU();
    setProgress(82, `Графика готова! ${state.results.gpu.detail}`);
    showResults();

    await sleep(500);

    // 4. Storage
    setProgress(87, 'Тест хранилища — операции записи...');
    state.results.storage = await benchStorage();
    setProgress(95, `Хранилище готово! ${state.results.storage.detail}`);
    showResults();

    // Done!
    setProgress(100, 'Тестирование завершено! 🎉');

    await sleep(600);

    totalScoreSection.style.display = 'block';
    showTotalScore();
    showComparison();
    showHistory();
    saveHistory();

    $('resetBtn').style.display = 'inline-block';
    state.running = false;
}

// ===== UTILS =====
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// ===== EVENT LISTENERS =====
$('startBtn').addEventListener('click', runBenchmarks);
$('resetBtn').addEventListener('click', () => {
    totalScoreSection.style.display = 'none';
    comparisonSection.style.display = 'none';
    resultsGrid.innerHTML = '';
    state.results = {};
    setProgress(0, 'Нажмите кнопку для начала тестирования');
    $('startBtn').style.display = 'inline-block';
    $('resetBtn').style.display = 'none';
});
$('clearHistoryBtn').addEventListener('click', () => {
    state.history = [];
    localStorage.removeItem('benchmark_history');
    historySection.style.display = 'none';
});

// ===== INIT =====
displaySpecs();
showHistory();
