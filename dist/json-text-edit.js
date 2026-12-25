"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.appendTopLevelStringProperty = appendTopLevelStringProperty;
exports.replaceTopLevelStringValue = replaceTopLevelStringValue;
function readStringLiteral(text, start) {
    let index = start + 1;
    let value = '';
    while (index < text.length) {
        const char = text[index];
        if (char === '\\') {
            value += text.slice(index, index + 2);
            index += 2;
            continue;
        }
        if (char === '"') {
            return { end: index + 1, value };
        }
        value += char;
        index += 1;
    }
    throw new Error(`Unterminated string literal in JSON text at offset ${start}`);
}
function skipWhitespace(text, start) {
    let index = start;
    while (index < text.length && /\s/.test(text[index])) {
        index += 1;
    }
    return index;
}
function findTopLevelStringValueSpan(text, key) {
    let depth = 0;
    let index = 0;
    while (index < text.length) {
        const char = text[index];
        if (char === '"') {
            const literal = readStringLiteral(text, index);
            const afterLiteral = skipWhitespace(text, literal.end);
            const isKey = text[afterLiteral] === ':';
            if (isKey && depth === 1 && literal.value === key) {
                const valueStart = skipWhitespace(text, afterLiteral + 1);
                if (text[valueStart] !== '"') {
                    return null;
                }
                return {
                    end: readStringLiteral(text, valueStart).end,
                    start: valueStart,
                };
            }
            index = literal.end;
            continue;
        }
        if (char === '{' || char === '[') {
            depth += 1;
        }
        else if (char === '}' || char === ']') {
            depth -= 1;
        }
        index += 1;
    }
    return null;
}
function appendTopLevelStringProperty(text, key, value) {
    const open = skipWhitespace(text, 0);
    if (text[open] !== '{') {
        throw new Error('The JSON text does not have an object at its root');
    }
    let depth = 0;
    let index = open;
    let close = null;
    let lastDelimiter = open;
    let lastKey = null;
    while (index < text.length) {
        const char = text[index];
        if (char === '"') {
            const literal = readStringLiteral(text, index);
            const afterLiteral = skipWhitespace(text, literal.end);
            if (depth === 1 && text[afterLiteral] === ':') {
                if (literal.value === key) {
                    throw new Error(`"${key}" is already a top-level property; replace its value instead of adding another`);
                }
                lastKey = {
                    delimiter: lastDelimiter,
                    end: literal.end,
                    start: index,
                    valueStart: skipWhitespace(text, afterLiteral + 1),
                };
            }
            index = literal.end;
            continue;
        }
        if (char === '{' || char === '[') {
            depth += 1;
        }
        else if (char === '}' || char === ']') {
            depth -= 1;
            if (depth === 0) {
                close = index;
                break;
            }
        }
        else if (char === ',' && depth === 1) {
            lastDelimiter = index;
        }
        index += 1;
    }
    if (close === null) {
        throw new Error('The JSON text has an object at its root that never closes');
    }
    const property = (leading, colon) => `${leading}${JSON.stringify(key)}${colon}${JSON.stringify(value)}`;
    if (lastKey === null) {
        return (text.slice(0, open + 1) +
            property('\n  ', ': ') +
            '\n' +
            text.slice(close));
    }
    const precedingWhitespace = text.slice(lastKey.delimiter + 1, lastKey.start);
    const leading = precedingWhitespace === '' ? ' ' : precedingWhitespace;
    const colon = text.slice(lastKey.end, lastKey.valueStart);
    let endOfLastValue = close;
    while (endOfLastValue > open && /\s/.test(text[endOfLastValue - 1])) {
        endOfLastValue -= 1;
    }
    return (text.slice(0, endOfLastValue) +
        ',' +
        property(leading, colon) +
        text.slice(endOfLastValue));
}
function replaceTopLevelStringValue(text, key, newValue) {
    const span = findTopLevelStringValueSpan(text, key);
    if (span === null) {
        return null;
    }
    return (text.slice(0, span.start) + JSON.stringify(newValue) + text.slice(span.end));
}
