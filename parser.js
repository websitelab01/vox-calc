/**
 * Natural language processing object specifically tailored 
 * for mathematical spoken structures translation.
 */
const MathSpeechParser = {
    // Number lexicon mapping dictionaries
    units: { 'zero':0, 'one':1, 'two':2, 'three':3, 'four':4, 'five':5, 'six':6, 'seven':7, 'eight':8, 'nine':9 },
    teens: { 'eleven':11, 'twelve':12, 'thirteen':13, 'fourteen':14, 'fifteen':15, 'sixteen':16, 'seventeen':17, 'eighteen':18, 'nineteen':19 },
    tens: { 'ten':10, 'twenty':20, 'thirty':30, 'forty':40, 'fifty':50, 'sixty':60, 'seventy':70, 'eighty':80, 'ninety':90 },
    magnitudes: { 'hundred':100, 'thousand':1000 },

    /**
     * Converts full alphanumeric English phrase representations of integers to numbers
     */
    wordsToNumbers(text) {
        let words = text.toLowerCase().replace(/-/g, ' ').split(' ');
        let total = 0;
        let current = 0;
        let parsedAny = false;
        let resultWords = [];

        for (let word of words) {
            if (this.units[word] !== undefined) {
                current += this.units[word];
                parsedAny = true;
            } else if (this.teens[word] !== undefined) {
                current += this.teens[word];
                parsedAny = true;
            } else if (this.tens[word] !== undefined) {
                current += this.tens[word];
                parsedAny = true;
            } else if (this.magnitudes[word] !== undefined) {
                let mag = this.magnitudes[word];
                if (current === 0) current = 1;
                current *= mag;
                if (mag >= 1000) {
                    total += current;
                    current = 0;
                }
                parsedAny = true;
            } else if (word === 'and') {
                // Continue chaining skip token processing
                continue;
            } else {
                if (parsedAny) {
                    total += current;
                    resultWords.push(total.toString());
                    total = 0;
                    current = 0;
                    parsedAny = false;
                }
                resultWords.push(word);
            }
        }
        if (parsedAny) {
            total += current;
            resultWords.push(total.toString());
        }
        return resultWords.join(' ');
    },

    /**
     * Normalizes linguistic structure tokens into safe math notation tokens
     */
    parse(transcript) {
        let text = transcript.toLowerCase().trim();

        // Check explicit global app voice configurations command operations
        if (['clear display', 'clear', 'reset'].includes(text)) return { command: 'CLEAR' };
        if (['delete', 'delete last', 'backspace'].includes(text)) return { command: 'DELETE' };

        // Convert word numbers representation into absolute digits
        text = this.wordsToNumbers(text);

        // Normalize math operation text strings 
        text = text.replace(/plus/g, '+')
                   .replace(/minus/g, '-')
                   .replace(/times|multiplied by/g, '*')
                   .replace(/divided by|over/g, '/')
                   .replace(/square root of\s*([\d.]+)/g, 'sqrt($1)')
                   .replace(/([\d.]+)\s*squared/g, '($1*$1)')
                   .replace(/([\d.]+)\s*percent of\s*([\d.]+)/g, '($1/100)*$2');

        // Cleanup residual visual reading verbalisms
        text = text.replace(/equals|is equal to/g, '');
        text = text.replace(/[^0-9+\-*/().\s|sqrt]/g, ''); 
        text = text.replace(/\s+/g, '');

        return { expression: text };
    },

    /**
     * Safe execution environment context parser resolving mathematical computations
     * safely without evaluating direct standard string vulnerability layers (no raw eval).
     */
    evaluate(expression) {
        if (!expression || expression === '0') return 0;
        
        try {
            // Tokenize expression components safely
            let sanitized = expression.replace(/sqrt\(([^)]+)\)/g, (_, match) => {
                let inside = this.evaluate(match);
                return Math.sqrt(inside);
            });

            // Math expressions validation layer 
            if (!/^[0-9+\-*/().\s]+$/.test(sanitized)) {
                throw new Error("Invalid Syntax");
            }

            // Using Function constructor inside encapsulated execution limits
            let computedResult = new Function(`return (${sanitized})`)();
            
            if (isNaN(computedResult) || !isFinite(computedResult)) {
                throw new Error("Math Error");
            }

            // Avoid long floating decimals (e.g., 0.1 + 0.2)
            return parseFloat(computedResult.toFixed(8));
        } catch (e) {
            return "Error";
        }
    }
};