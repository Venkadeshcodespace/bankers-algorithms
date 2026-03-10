// utility helpers
function parseMatrix(inputStr, rows, cols) {
    const tokens = inputStr.split(/[ ,]+/).filter(t => t !== '');
    if (tokens.length !== rows * cols) return null;
    const mat = [];
    for (let i = 0; i < rows; i++) {
        mat.push(tokens.slice(i * cols, (i + 1) * cols).map(Number));
    }
    return mat;
}

function parseVector(str, len) {
    const tokens = str.split(/[ ,]+/).filter(t => t !== '');
    if (tokens.length !== len) return null;
    return tokens.map(Number);
}

function generateEmptyTable(rows, cols, idPrefix) {
    const table = document.createElement('table');
    for (let i = 0; i < rows; i++) {
        const tr = document.createElement('tr');
        for (let j = 0; j < cols; j++) {
            const td = document.createElement('td');
            const input = document.createElement('input');
            input.type = 'number';
            input.min = 0;
            input.value = 0;
            input.dataset.row = i;
            input.dataset.col = j;
            input.id = `${idPrefix}_${i}_${j}`;
            td.appendChild(input);
            tr.appendChild(td);
        }
        table.appendChild(tr);
    }
    return table;
}

function readTable(rows, cols, idPrefix) {
    const mat = [];
    for (let i = 0; i < rows; i++) {
        const row = [];
        for (let j = 0; j < cols; j++) {
            const val = parseInt(document.getElementById(`${idPrefix}_${i}_${j}`).value, 10);
            row.push(isNaN(val) ? 0 : val);
        }
        mat.push(row);
    }
    return mat;
}

// Banker's algorithms
function safetyAlgorithm(allocation, max, available) {
    const p = allocation.length;
    const r = available.length;
    const need = allocation.map((row, i) => row.map((val, j) => max[i][j] - val));
    const work = available.slice();
    const finish = new Array(p).fill(false);
    const sequence = [];
    let changed = true;
    while (sequence.length < p && changed) {
        changed = false;
        for (let i = 0; i < p; i++) {
            if (!finish[i]) {
                const can = need[i].every((n, j) => n <= work[j]);
                if (can) {
                    for (let j = 0; j < r; j++) work[j] += allocation[i][j];
                    finish[i] = true;
                    sequence.push(i);
                    changed = true;
                }
            }
        }
    }
    const safe = sequence.length === p;
    return { safe, sequence };
}

function requestAlgorithm(allocation, max, available, reqProc, request) {
    const p = allocation.length;
    const r = available.length;
    // make copies
    const alloc = allocation.map(row => row.slice());
    const maxMat = max.map(row => row.slice());
    const avail = available.slice();

    // check request <= need
    const need = alloc.map((row, i) => row.map((val, j) => maxMat[i][j] - val));
    if (reqProc < 0 || reqProc >= p) return { granted: false, reason: 'invalid process' };
    if (request.some((req, j) => req > need[reqProc][j])) {
        return { granted: false, reason: 'request exceeds maximum need' };
    }
    if (request.some((req, j) => req > avail[j])) {
        return { granted: false, reason: 'resources not available' };
    }
    // pretend allocate
    for (let j = 0; j < r; j++) {
        avail[j] -= request[j];
        alloc[reqProc][j] += request[j];
    }
    // safety check
    const { safe, sequence } = safetyAlgorithm(alloc, maxMat, avail);
    return { granted: safe, sequence };
}

// UI handlers
function refreshMatrices() {
    const p = parseInt(document.getElementById('numProcesses').value, 10);
    const r = parseInt(document.getElementById('numResources').value, 10);
    const matDiv = document.getElementById('matrices');
    matDiv.innerHTML = '';

    const allocDiv = document.createElement('div');
    allocDiv.className = 'matrix';
    allocDiv.innerHTML = '<h3>Allocation</h3>';
    allocDiv.appendChild(generateEmptyTable(p, r, 'alloc'));

    const maxDiv = document.createElement('div');
    maxDiv.className = 'matrix';
    maxDiv.innerHTML = '<h3>Maximum</h3>';
    maxDiv.appendChild(generateEmptyTable(p, r, 'max'));

    const availDiv = document.createElement('div');
    availDiv.className = 'matrix';
    availDiv.innerHTML = '<h3>Available</h3>';
    const availTable = document.createElement('table');
    const tr = document.createElement('tr');
    for (let j = 0; j < r; j++) {
        const td = document.createElement('td');
        const input = document.createElement('input');
        input.type = 'number';
        input.min = 0;
        input.value = 0;
        input.id = `avail_${j}`;
        td.appendChild(input);
        tr.appendChild(td);
    }
    availTable.appendChild(tr);
    availDiv.appendChild(availTable);

    matDiv.appendChild(allocDiv);
    matDiv.appendChild(maxDiv);
    matDiv.appendChild(availDiv);

    // update request section vector length display
    document.getElementById('resCount').textContent = r;
}

function readAvailable(r) {
    const vec = [];
    for (let j = 0; j < r; j++) {
        const val = parseInt(document.getElementById(`avail_${j}`).value, 10);
        vec.push(isNaN(val) ? 0 : val);
    }
    return vec;
}

function runSafety() {
    const p = parseInt(document.getElementById('numProcesses').value, 10);
    const r = parseInt(document.getElementById('numResources').value, 10);
    const alloc = readTable(p, r, 'alloc');
    const maxMat = readTable(p, r, 'max');
    const avail = readAvailable(r);
    const { safe, sequence } = safetyAlgorithm(alloc, maxMat, avail);
    const resultDiv = document.getElementById('result');
    if (safe) {
        resultDiv.textContent = 'System is in a SAFE state. Sequence: ' + sequence.join(' -> ');
    } else {
        resultDiv.textContent = 'System is UNSAFE (no safe sequence).';
    }
}

function runRequest() {
    const p = parseInt(document.getElementById('numProcesses').value, 10);
    const r = parseInt(document.getElementById('numResources').value, 10);
    const alloc = readTable(p, r, 'alloc');
    const maxMat = readTable(p, r, 'max');
    const avail = readAvailable(r);
    const proc = parseInt(document.getElementById('requestProcess').value, 10);
    const reqVec = parseVector(document.getElementById('requestVector').value, r);
    const resultDiv = document.getElementById('result');
    if (!reqVec) {
        resultDiv.textContent = 'Invalid request vector';
        return;
    }
    const { granted, reason, sequence } = requestAlgorithm(alloc, maxMat, avail, proc, reqVec);
    if (granted) {
        resultDiv.textContent = 'Request GRANTED. Safe sequence after allocation: ' + sequence.join(' -> ');
    } else {
        resultDiv.textContent = 'Request DENIED.' + (reason ? ' (' + reason + ')' : '');
    }
}

// event wiring
window.addEventListener('DOMContentLoaded', () => {
    document.getElementById('generate').addEventListener('click', refreshMatrices);
    document.getElementById('safeAlgo').addEventListener('click', () => {
        document.getElementById('safeAlgo').classList.add('active');
        document.getElementById('requestAlgo').classList.remove('active');
        document.getElementById('requestSection').classList.add('hidden');
    });
    document.getElementById('requestAlgo').addEventListener('click', () => {
        document.getElementById('requestAlgo').classList.add('active');
        document.getElementById('safeAlgo').classList.remove('active');
        document.getElementById('requestSection').classList.remove('hidden');
    });
    document.getElementById('run').addEventListener('click', () => {
        if (document.getElementById('safeAlgo').classList.contains('active')) {
            runSafety();
        } else {
            runRequest();
        }
    });
    // initial generate
    refreshMatrices();
});