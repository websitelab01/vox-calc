document.addEventListener('DOMContentLoaded', () => {
    // UI Selectors Cache
    const micBtn = document.getElementById('mic-btn');
    const calcPanel = document.querySelector('.calculator-panel');
    const statusText = document.getElementById('listening-status');
    const transcriptDisplay = document.getElementById('speech-transcript');
    const exprDisplay = document.getElementById('math-expression');
    const resultDisplay = document.getElementById('math-result');
    const ttsToggle = document.getElementById('tts-toggle');
    const historyToggle = document.getElementById('history-toggle');
    const historySidebar = document.getElementById('history-sidebar');
    const historyList = document.getElementById('history-list');
    const clearHistoryBtn = document.getElementById('clear-history-btn');
    const helpTrigger = document.getElementById('help-trigger');
    const helpModal = document.getElementById('help-modal');
    const closeModal = document.getElementById('close-modal');
    const keypad = document.querySelector('.keypad');

    // Application States
    let isListening = false;
    let ttsEnabled = true;
    let currentExpression = '0';
    let computationHistory = JSON.parse(localStorage.getItem('voxcalc_history')) || [];

    // Initialize state setups
    renderHistory();
    if(ttsEnabled) ttsToggle.classList.add('active');

    // Speech Recognition Interface Interceptor setup
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    let recognition = null;

    if (SpeechRecognition) {
        recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = false;
        recognition.lang = 'en-US';

        recognition.onstart = () => {
            isListening = true;
            calcPanel.classList.add('listening');
            statusText.textContent = "Listening intelligently...";
        };

        recognition.onerror = (event) => {
            console.error(event.error);
            statusText.textContent = `Error: ${event.error}`;
            stopListeningState();
        };

        recognition.onend = () => {
            stopListeningState();
        };

        recognition.onresult = (event) => {
            const transcript = event.results[0][0].transcript;
            transcriptDisplay.textContent = `Spoken: "${transcript}"`;
            processVoiceInput(transcript);
        };
    } else {
        statusText.textContent = "Voice engine unsupported in browser.";
        micBtn.style.opacity = "0.4";
        micBtn.style.pointerEvents = "none";
    }

    function stopListeningState() {
        isListening = false;
        calcPanel.classList.remove('listening');
        statusText.textContent = "Microphone Idle";
    }

    // Voice Processing Mechanism Interface
    function processVoiceInput(transcript) {
        const parsed = MathSpeechParser.parse(transcript);

        if (parsed.command) {
            executeCommand(parsed.command);
            return;
        }

        if (parsed.expression) {
            if (currentExpression === '0') {
                currentExpression = parsed.expression;
            } else {
                // If operator is already placed or implied, append cleanly
                const lastChar = currentExpression.slice(-1);
                if (['+','-','*','/'].includes(lastChar) || parsed.expression.startsWith('+') || parsed.expression.startsWith('-') || parsed.expression.startsWith('*') || parsed.expression.startsWith('/')) {
                    currentExpression += parsed.expression;
                } else {
                    currentExpression = parsed.expression; // Default replace if isolated sequence
                }
            }
            updateDisplay();
            evaluateCalculation();
        } else {
            transcriptDisplay.textContent = "Could not parse math expression.";
        }
    }

    function executeCommand(command) {
        if (command === 'CLEAR') {
            currentExpression = '0';
            transcriptDisplay.textContent = "Display Cleared via Voice";
            updateDisplay();
            resultDisplay.textContent = "= 0";
        } else if (command === 'DELETE') {
            handleDelete();
        }
    }

    // Calculator Actions Engine Interface
    function handleKeypadPress(val) {
        if (currentExpression === '0' && !['+','-','*','/'].includes(val)) {
            currentExpression = val;
        } else {
            currentExpression += val;
        }
        updateDisplay();
    }

    function handleDelete() {
        if (currentExpression.length > 1) {
            currentExpression = currentExpression.slice(0, -1);
        } else {
            currentExpression = '0';
        }
        updateDisplay();
    }

    function updateDisplay() {
        exprDisplay.textContent = currentExpression;
    }

    function evaluateCalculation() {
        let res = MathSpeechParser.evaluate(currentExpression);
        resultDisplay.textContent = `= ${res}`;
        
        if (res !== "Error" && currentExpression !== '0') {
            speakOutput(`${currentExpression.replace(/\*/g, 'times').replace(/\//g, 'divided by')} equals ${res}`);
            saveHistoryItem(currentExpression, res);
        }
    }

    // Audio Output Synthesis Configuration
    function speakOutput(phrase) {
        if (!ttsEnabled) return;
        window.speechSynthesis.cancel(); // Terminate hanging cues
        const utterance = new SpeechSynthesisUtterance(phrase);
        utterance.rate = 1.05;
        window.speechSynthesis.speak(utterance);
    }

    // Persistent Local Storage History Engine
    function saveHistoryItem(expr, result) {
        // Prevent duplicate consecutive updates
        if(computationHistory.length > 0 && computationHistory[0].expr === expr) return;
        
        computationHistory.unshift({ expr, result });
        if (computationHistory.length > 20) computationHistory.pop(); // Cap length
        localStorage.setItem('voxcalc_history', JSON.stringify(computationHistory));
        renderHistory();
    }

    function renderHistory() {
        if (computationHistory.length === 0) {
            historyList.innerHTML = '<p class="empty-state">No historical calculations yet.</p>';
            return;
        }
        historyList.innerHTML = computationHistory.map((item, idx) => `
            <div class="history-item" data-index="${idx}">
                <div class="hist-expr">${item.expr}</div>
                <div class="hist-res">= ${item.result}</div>
            </div>
        `).join('');

        // Attach click actions to recall parameters
        document.querySelectorAll('.history-item').forEach(el => {
            el.addEventListener('click', () => {
                const item = computationHistory[el.dataset.index];
                currentExpression = item.expr;
                updateDisplay();
                resultDisplay.textContent = `= ${item.result}`;
            });
        });
    }

    // Event Interactions Listeners Wireup
    micBtn.addEventListener('click', () => {
        if (!recognition) return;
        if (isListening) {
            recognition.stop();
        } else {
            recognition.start();
        }
    });

    keypad.addEventListener('click', (e) => {
        const target = e.target;
        if (!target.classList.contains('key')) return;

        if (target.classList.contains('num-key') || target.classList.contains('operator-key')) {
            handleKeypadPress(target.dataset.val);
        } else if (target.dataset.action === 'clear') {
            currentExpression = '0';
            updateDisplay();
            resultDisplay.textContent = "= 0";
        } else if (target.dataset.action === 'delete') {
            handleDelete();
        }
    });

    document.getElementById('equals-btn').addEventListener('click', evaluateCalculation);

    ttsToggle.addEventListener('click', () => {
        ttsEnabled = !ttsEnabled;
        ttsToggle.classList.toggle('active', ttsEnabled);
    });

    historyToggle.addEventListener('click', () => {
        historySidebar.classList.toggle('hidden');
    });

    clearHistoryBtn.addEventListener('click', () => {
        computationHistory = [];
        localStorage.removeItem('voxcalc_history');
        renderHistory();
    });

    // Modals interactions Event hooks
    helpTrigger.addEventListener('click', () => helpModal.classList.add('open'));
    closeModal.addEventListener('click', () => helpModal.classList.remove('open'));
    window.addEventListener('click', (e) => { if(e.target === helpModal) helpModal.classList.remove('open'); });
});