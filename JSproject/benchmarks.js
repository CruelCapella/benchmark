// ===== CPU Benchmark: Prime finding (measured time) =====
async function benchCPU() {
    let totalPrimes = 0;
    const targetTime = 3000; // ~3 seconds
    const startTime = performance.now();
    let maxN = 1;

    while (performance.now() - startTime < targetTime) {
        for (let n = 2; n <= maxN; n++) {
            let isPrime = true;
            if (n < 2) isPrime = false;
            else if (n === 2) isPrime = true;
            else if (n % 2 === 0) isPrime = false;
            else {
                for (let i = 3; i <= Math.sqrt(n); i += 2) {
                    if (n % i === 0) { isPrime = false; break; }
                }
            }
            if (isPrime) totalPrimes++;
        }
        maxN++;
    }

    return {
        score: Math.round(totalPrimes / 10),
        detail: `Найдено ${totalPrimes.toLocaleString()} простых чисел за ~3 сек`
    };
}

// ===== Memory Benchmark: Read/write throughput =====
async function benchMemory() {
    const sizes = [1 << 20, 4 * 1024 * 1024, 16 * 1024 * 1024]; // 1MB, 4MB, 16MB
    const passes = 10;
    let totalThroughput = 0;
    let count = 0;

    for (const size of sizes) {
        try {
            // Prevent GC and compiler optimizations
            let sink = 0;

            // Write test
            const buf = new Uint8Array(size);
            let writeStart = performance.now();
            for (let p = 0; p < passes; p++) {
                for (let i = 0; i < size; i += 4) {
                    buf[i]     = i & 0xFF;
                    buf[i + 1] = (i >> 8) & 0xFF;
                    buf[i + 2] = (i >> 16) & 0xFF;
                    buf[i + 3] = (i >> 24) & 0xFF;
                }
            }
            const writeTime = (performance.now() - writeStart) / 1000; // seconds

            // Read test
            let readStart = performance.now();
            for (let p = 0; p < passes; p++) {
                for (let i = 0; i < size; i += 4) {
                    sink += buf[i] | (buf[i + 1] << 8) | (buf[i + 2] << 16) | (buf[i + 3] << 24);
                }
            }
            const readTime = (performance.now() - readStart) / 1000;

            // Force sink to be used
            if (sink < 0) console.log(sink);

            // MB/s calculation
            const writeMBs = (size * passes) / (1024 * 1024) / writeTime;
            const readMBs = (size * passes) / (1024 * 1024) / readTime;
            totalThroughput += writeMBs + readMBs;
            count++;
        } catch (e) {
            break; // Too large, stop
        }
    }

    const avgMbps = count > 0 ? totalThroughput / count : 0;
    // Typical range: 5000-60000+ MB/s for modern systems
    // Normalize to score 0-10000 scale
    const score = Math.min(Math.round(avgMbps * 0.3), 9999);

    return {
        score: score,
        detail: `Запись + чтение ~${Math.round(avgMbps).toLocaleString()} МБ/с суммарно`
    };
}

// ===== GPU Benchmark: Canvas 2D particle rendering =====
async function benchGPU() {
    const canvas = document.createElement('canvas');
    const size = Math.min(Math.max(window.innerWidth, window.innerHeight), 800) >> 1; // half screen, min 800
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    if (!ctx) {
        return { score: 0, detail: 'Canvas 2D не поддерживается' };
    }

    let totalRendered = 0;
    const targetFrames = 300; // render this many frames
    const startTime = performance.now();
    let frameCount = 0;

    // Progressive difficulty: start with fewer particles, increase
    const baseParticles = 1000;
    const growthPerFifth = Math.floor(baseParticles / 5);

    for (let f = 0; f < targetFrames; f++) {
        ctx.clearRect(0, 0, size, size);

        // Increase particles over time to stress test GPU
        const particles = baseParticles + Math.floor(f * growthPerFifth / targetFrames);

        for (let i = 0; i < particles; i++) {
            const x = Math.random() * size;
            const y = Math.random() * size;
            const r = Math.random() * 3 + 1;

            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fillStyle = `hsla(${(x / size) * 360}, 70%, 60%, 0.5)`;
            ctx.fill();
        }

        totalRendered += particles;
        frameCount++;

        // Stop after ~4 seconds
        if (performance.now() - startTime > 4000) break;
    }

    const duration = (performance.now() - startTime) / 1000; // seconds
    const fps = Math.round(frameCount / duration);
    const particlesPerSecond = Math.round(totalRendered / duration);

    // Score based on particles rendered per second (normalized)
    // Typical: 50k-500k particles/sec, scale to 10000 max
    const score = Math.min(Math.round(particlesPerSecond / 50), 9999);

    return {
        score: score,
        detail: `${totalRendered.toLocaleString()} фигур за ${duration.toFixed(1)} сек (${fps} FPS)`
    };
}

// ===== Storage Benchmark: localStorage throughput =====
async function benchStorage() {
    const testKey = '__bench_mk_test__';
    const dataSizes = [
        1024,       // 1 KB
        10 * 1024,  // 10 KB
        100 * 1024, // 100 KB
    ];

    let totalOpsWritten = 0;
    let totalBytesWritten = 0;
    const targetTime = 3000; // ~3 seconds for the measured phase
    let startTime = performance.now();

    // Phase 1: quick test with known sizes to establish baseline
    for (const size of dataSizes) {
        const data = 'A'.repeat(size);
        let ops = 0;
        const t0 = performance.now();

        while (performance.now() - t0 < 500) { // each phase: ~0.5 sec
            localStorage.setItem(testKey, data);
            const readBack = localStorage.getItem(testKey);
            if (readBack && readBack === data) ops++;
            else break;
        }

        totalOpsWritten += ops;
        totalBytesWritten += ops * size;
    }

    // Phase 2: rapid cycle with 4KB chunks — measure throughput
    const chunkData = 'B'.repeat(4096);
    startTime = performance.now();

    while (performance.now() - startTime < targetTime) {
        let ops = 0;
        const batchStart = performance.now();

        // Batch of writes
        for (let i = 0; i < 50 && performance.now() - batchStart < 100; i++) {
            localStorage.setItem(testKey, chunkData);
            localStorage.removeItem(testKey);
            ops++;
        }

        totalOpsWritten += ops;
        totalBytesWritten += ops * 4096 * 2; // write + remove
    }

    const duration = (performance.now() - startTime) / 1000;
    const throughput = totalBytesWritten / (1024 * 1024) / duration; // MB/s

    // Score based on operations (typical: 500-5000 ops in 3 sec for localStorage)
    // Scale to 10000 max
    const score = Math.min(Math.round(totalOpsWritten * 1.5), 9999);

    return {
        score: score,
        detail: `${totalOpsWritten.toLocaleString()} операций (${Math.round(throughput)} МБ/с за ${duration.toFixed(0)} сек)`
    };
}

// ===== System Info Detection =====
function getSystemInfo() {
    const ua = navigator.userAgent;
    const cores = navigator.hardwareConcurrency || '—';
    const memory = navigator.deviceMemory || '—';
    const screenRes = `${screen.width}×${screen.height}`;
    const pixelRatio = window.devicePixelRatio || 1;

    // Browser detection
    let browser = 'Неизвестный';
    if (ua.includes('Firefox')) browser = 'Firefox';
    else if (ua.includes('Edg')) browser = 'Microsoft Edge';
    else if (ua.includes('Chrome')) browser = 'Google Chrome';
    else if (ua.includes('Safari')) browser = 'Safari';

    // Platform
    let platform = 'Неизвестная ОС';
    if (ua.includes('Windows NT 10') || ua.includes('Windows 11')) platform = 'Windows 11/10';
    else if (ua.includes('Mac OS X')) platform = 'macOS';
    else if (ua.includes('Linux')) platform = 'Linux';
    else if (ua.includes('Android')) platform = 'Android';
    else if (ua.includes('iOS')) platform = 'iOS';

    // GPU detection (WebGL renderer)
    let gpu = 'Интегрированная графика';
    try {
        const gl = document.createElement('canvas').getContext('webgl') ||
                    document.createElement('canvas').getContext('experimental-webgl');
        if (gl) {
            const ext = gl.getExtension('WEBGL_debug_renderer_info');
            if (ext) {
                gpu = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
            } else {
                gpu = gl.getParameter(gl.RENDERER);
            }
        }
    } catch {}

    return {
        cores,
        memory,
        screenRes,
        pixelRatio: `${pixelRatio}x`,
        browser,
        platform,
        gpu: gpu || 'Не определено'
    };
}
