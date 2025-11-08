#!/usr/bin/env node

/**
 * classifyGrammar.test.js
 * 针对 Chomsky 文法分类器核心逻辑的白盒测试脚本 (v3.0 - 支持多字符符号)
 * 
 * 改进内容：
 * 1. 支持多字符符号（符号数组而非字符串）
 * 2. 修正 Type 2 分类：统一为CFG
 * 3. 修正 Type 3 检查：禁止混合左右线性
 * 4. 修正 Type 1 检查：left必须包含至少一个非终结符
 * 5. 添加多字符符号测试用例
 * 
 * 运行方式:
 * $ node classifyGrammar.test.js
 */

//=================================================================
// 1. 被测函数 (Function Under Test) - v3.0
//=================================================================

const EPSILON = 'ε';

/**
 * Classify grammar according to Chomsky hierarchy (v3.0 - 支持多字符符号)
 * @param {Array} productions - Array of production objects with symbol arrays
 * @param {Set} vn - Non-terminals set
 * @param {Set} vt - Terminals set
 * @param {String} startSymbol - Start symbol
 * @returns {Object} - { type, description, details }
 */
function classifyGrammar(productions, vn, vt, startSymbol) {
    const sOnRHS = productions.some(p => p.right.includes(startSymbol));
    
    const type3Result = checkType3(productions, vn, vt, startSymbol, sOnRHS);
    if (type3Result.isType3) {
        return {
            type: 3,
            description: 'Chomsky 3型文法（正则文法）',
            details: type3Result.details
        };
    }
    
    const type2Result = checkType2(productions, vn, startSymbol, sOnRHS);
    if (type2Result.isType2) {
        return {
            type: 2,
            description: 'Chomsky 2型文法（上下文无关文法）',
            details: type2Result.details
        };
    }
    
    const type1Result = checkType1(productions, vn, startSymbol, sOnRHS);
    if (type1Result.isType1) {
        return {
            type: 1,
            description: 'Chomsky 1型文法（上下文相关文法）',
            details: type1Result.details
        };
    }
    
    return {
        type: 0,
        description: 'Chomsky 0型文法（无限制文法）',
        details: '产生式不满足1型/2型/3型的任何约束条件'
    };
}

function checkType3(productions, vn, vt, startSymbol, sOnRHS) {
    let hasRightLinear = false;
    let hasLeftLinear = false;
    let hasNonLinear = false;
    
    for (const p of productions) {
        const { left, right } = p;
        const isEpsilon = right.length === 1 && right[0] === EPSILON;
        
        if (left.length !== 1 || !vn.has(left[0])) {
            return { isType3: false };
        }
        
        if (isEpsilon) {
            if (left[0] !== startSymbol || sOnRHS) {
                return { isType3: false };
            }
            continue;
        }
        
        let isRightLinear = false;
        let isLeftLinear = false;
        
        // Check if all symbols are terminals (A → w where w ∈ VT*)
        const allTerminals = right.every(s => vt.has(s));
        
        if (allTerminals) {
            // A → w (both right and left linear)
            isRightLinear = true;
            isLeftLinear = true;
        } else {
            // Check right-linear: A → wB (w ∈ VT*, B ∈ VN)
            if (right.length >= 1 && vn.has(right[right.length - 1])) {
                const prefix = right.slice(0, -1);
                if (prefix.length === 0 || prefix.every(s => vt.has(s))) {
                    isRightLinear = true;
                }
            }
            
            // Check left-linear: A → Bw (B ∈ VN, w ∈ VT*)
            if (right.length >= 1 && vn.has(right[0])) {
                const suffix = right.slice(1);
                if (suffix.length === 0 || suffix.every(s => vt.has(s))) {
                    isLeftLinear = true;
                }
            }
        }
        
        if (!isRightLinear && !isLeftLinear) {
            hasNonLinear = true;
            break;
        }
        
        if (isRightLinear && !isLeftLinear) {
            hasRightLinear = true;
        }
        if (isLeftLinear && !isRightLinear) {
            hasLeftLinear = true;
        }
    }
    
    if (hasNonLinear || (hasRightLinear && hasLeftLinear)) {
        return { isType3: false };
    }
    
    if (hasRightLinear || hasLeftLinear) {
        const linearType = hasRightLinear ? '右线性' : '左线性';
        
        // Check if using extended form (multi-terminal strings)
        const hasMultiTerminal = productions.some(p => {
            const { right } = p;
            if (right.length === 1 && right[0] === EPSILON) return false;
            
            // Count consecutive terminals
            let termCount = 0;
            for (const sym of right) {
                if (vt.has(sym)) termCount++;
                else break;
            }
            return termCount > 1;
        });
        
        let details = `${linearType}正则文法`;
        if (hasMultiTerminal) {
            details += '（扩展形式，支持多终结符串 w ∈ VT*，等价于标准Type 3）';
        }
        
        return {
            isType3: true,
            details
        };
    }
    
    return {
        isType3: true,
        details: '正则文法'
    };
}

function checkType2(productions, vn, startSymbol, sOnRHS) {
    let hasEpsilon = false;
    
    for (const p of productions) {
        const { left, right } = p;
        
        if (left.length !== 1 || !vn.has(left[0])) {
            return { isType2: false };
        }
        
        if (right.length === 1 && right[0] === EPSILON) {
            hasEpsilon = true;
        }
    }
    
    let details = '所有产生式形式为 A → α（A为单个非终结符）';
    if (hasEpsilon) {
        details += '，包含ε产生式';
    }
    
    return {
        isType2: true,
        details
    };
}

function checkType1(productions, vn, startSymbol, sOnRHS) {
    for (const p of productions) {
        const { left, right } = p;
        const isEpsilon = right.length === 1 && right[0] === EPSILON;
        
        const hasNonTerminal = left.some(symbol => vn.has(symbol));
        if (!hasNonTerminal) {
            return { isType1: false };
        }
        
        const rightLen = isEpsilon ? 0 : right.length;
        if (left.length > rightLen) {
            if (left.length === 1 && left[0] === startSymbol && isEpsilon && !sOnRHS) {
                continue;
            }
            return { isType1: false };
        }
    }
    
    return {
        isType1: true,
        details: '满足长度单调性约束：|α| ≤ |β|'
    };
}

//=================================================================
// 2. 简易测试框架 (Mini Test Runner)
//=================================================================
let passed = 0;
let failed = 0;
const testCases = [];

function describe(suiteName, fn) {
    console.log(`\n--- ${suiteName} ---`);
    fn();
}

function it(testName, fn) {
    testCases.push({ testName, fn });
}

function expect(actual) {
    return {
        toBe: (expected) => {
            if (actual !== expected) {
                throw new Error(`\n  AssertionError: \n    Expected: ${JSON.stringify(expected)}\n    Received: ${JSON.stringify(actual)}`);
            }
        }
    };
}

// 测试辅助函数 (v3.0 - 支持符号数组)
const vn = (arr) => new Set(arr);
const vt = (arr) => new Set(arr);

// P 函数：解析产生式字符串为符号数组格式
// 格式: "S -> a A" 表示 left: ['S'], right: ['a', 'A']
const P = (arr) => arr.map(s => {
    const parts = s.split(' -> ');
    return {
        left: parts[0].trim().split(/\s+/),
        right: parts[1].trim() === EPSILON ? [EPSILON] : parts[1].trim().split(/\s+/)
    };
});

//=================================================================
// 3. 测试用例 (Test Cases) - v3.0 支持多字符符号
//=================================================================

describe('Chomsky 文法分类器 - v3.0 测试（支持多字符符号）', () => {

    // ============================================================================
    // Type 3 (Regular Grammar) Tests - 单字符
    // ============================================================================
    
    it('[Type 3] 单字符: 应识别标准右线性正则文法', () => {
        const productions = P(['S -> a S', 'S -> a']);
        const result = classifyGrammar(productions, vn(['S']), vt(['a']), 'S');
        expect(result.type).toBe(3);
    });

    it('[Type 3] 单字符: 应识别标准左线性正则文法', () => {
        const productions = P(['S -> S a', 'S -> a']);
        const result = classifyGrammar(productions, vn(['S']), vt(['a']), 'S');
        expect(result.type).toBe(3);
    });

    it('[Type 3] 单字符: 混合左右线性应降级为Type 2', () => {
        const productions = P(['S -> a A', 'S -> B a']);
        const result = classifyGrammar(productions, vn(['S', 'A', 'B']), vt(['a']), 'S');
        expect(result.type).toBe(2);
    });

    // ============================================================================
    // Type 3 Tests - 多字符符号
    // ============================================================================
    
    it('[Type 3] 多字符: 应识别右线性正则文法', () => {
        // NP -> the N | a N
        const productions = P(['NP -> the N', 'NP -> a N', 'N -> cat', 'N -> dog']);
        const result = classifyGrammar(
            productions,
            vn(['NP', 'N']),
            vt(['the', 'a', 'cat', 'dog']),
            'NP'
        );
        expect(result.type).toBe(3);
    });

    it('[Type 3] 多字符: 应识别左线性正则文法', () => {
        // S -> S plus | S minus | num
        const productions = P(['S -> S plus', 'S -> S minus', 'S -> num']);
        const result = classifyGrammar(
            productions,
            vn(['S']),
            vt(['plus', 'minus', 'num']),
            'S'
        );
        expect(result.type).toBe(3);
    });

    it('[Type 3] 多字符: 多终结符后跟非终结符 A -> w1 w2 B (右线性)', () => {
        // A -> hello world B (多终结符 + 非终结符，应为Type 3右线性)
        const productions = P(['A -> hello world B', 'B -> end']);
        const result = classifyGrammar(
            productions,
            vn(['A', 'B']),
            vt(['hello', 'world', 'end']),
            'A'
        );
        expect(result.type).toBe(3); // 应为Type 3
    });

    it('[Type 3] 多字符: 纯多终结符串 A -> w1 w2 w3 (右线性)', () => {
        // A -> one two three (纯终结符串，应为Type 3)
        const productions = P(['A -> one two three']);
        const result = classifyGrammar(
            productions,
            vn(['A']),
            vt(['one', 'two', 'three']),
            'A'
        );
        expect(result.type).toBe(3);
    });

    it('[Type 3] 多字符: 非终结符后跟多终结符 A -> B w1 w2 (左线性)', () => {
        // A -> B hello world (非终结符 + 多终结符，应为Type 3左线性)
        const productions = P(['A -> B hello world', 'B -> start']);
        const result = classifyGrammar(
            productions,
            vn(['A', 'B']),
            vt(['hello', 'world', 'start']),
            'A'
        );
        expect(result.type).toBe(3);
    });

    it('[Type 3] 混合:有非终结符在中间应降级为Type 2', () => {
        // S -> a B c (非终结符B在中间，不符合线性，应为Type 2)
        const productions = P(['S -> a B c', 'B -> x']);
        const result = classifyGrammar(
            productions,
            vn(['S', 'B']),
            vt(['a', 'c', 'x']),
            'S'
        );
        expect(result.type).toBe(2);
    });

    // ============================================================================
    // Type 2 (Context-Free Grammar) Tests
    // ============================================================================
    
    it('[Type 2] 单字符: 应识别标准上下文无关文法', () => {
        const productions = P(['S -> a S b', 'S -> a b']);
        const result = classifyGrammar(productions, vn(['S']), vt(['a', 'b']), 'S');
        expect(result.type).toBe(2);
    });

    it('[Type 2] 多字符: 应识别简单CFG', () => {
        // S -> NP VP
        const productions = P(['S -> NP VP', 'NP -> Det N', 'VP -> V', 'Det -> the', 'N -> cat', 'V -> runs']);
        const result = classifyGrammar(
            productions,
            vn(['S', 'NP', 'VP', 'Det', 'N', 'V']),
            vt(['the', 'cat', 'runs']),
            'S'
        );
        expect(result.type).toBe(2);
    });

    it('[Type 2] 多字符: 包含ε产生式的CFG', () => {
        const productions = P(['S -> NP VP', 'VP -> V NP', 'VP -> V', 'NP -> ε']);
        const result = classifyGrammar(
            productions,
            vn(['S', 'NP', 'VP', 'V']),
            vt([]),
            'S'
        );
        expect(result.type).toBe(2);
    });

    it('[Type 2] 多字符: 算术表达式文法', () => {
        // Expr -> Expr + Term | Term
        const productions = P([
            'Expr -> Expr plus Term',
            'Expr -> Term',
            'Term -> Term times Factor',
            'Term -> Factor',
            'Factor -> num'
        ]);
        const result = classifyGrammar(
            productions,
            vn(['Expr', 'Term', 'Factor']),
            vt(['plus', 'times', 'num']),
            'Expr'
        );
        expect(result.type).toBe(2);
    });

    // ============================================================================
    // Type 1 (Context-Sensitive Grammar) Tests
    // ============================================================================
    
    it('[Type 1] 单字符: 应识别标准上下文相关文法', () => {
        const productions = P(['S -> a S B C', 'C B -> B C']);
        const result = classifyGrammar(productions, vn(['S', 'B', 'C']), vt(['a']), 'S');
        expect(result.type).toBe(1);
    });

    it('[Type 1] 多字符: 应识别CSG', () => {
        // AB -> BA (symbol swap)
        const productions = P(['S -> Sym1 Sym2', 'Sym1 Sym2 -> Sym2 Sym1']);
        const result = classifyGrammar(
            productions,
            vn(['S', 'Sym1', 'Sym2']),
            vt([]),
            'S'
        );
        expect(result.type).toBe(1);
    });

    it('[Type 1] 多字符: 左侧必须包含非终结符', () => {
        // "the cat" -> "word" (纯终结符左侧) 应为Type 0
        const productions = P(['the cat -> word']);
        const result = classifyGrammar(
            productions,
            vn(['S']),
            vt(['the', 'cat', 'word']),
            'S'
        );
        expect(result.type).toBe(0);
    });

    // ============================================================================
    // Type 0 (Unrestricted Grammar) Tests
    // ============================================================================
    
    it('[Type 0] 单字符: 违反长度约束', () => {
        const productions = P(['A B -> C']);
        const result = classifyGrammar(productions, vn(['A', 'B', 'C']), vt([]), 'A');
        expect(result.type).toBe(0);
    });

    it('[Type 0] 多字符: 违反长度约束', () => {
        const productions = P(['Sym1 Sym2 -> X']);
        const result = classifyGrammar(
            productions,
            vn(['Sym1', 'Sym2', 'X']),
            vt([]),
            'Sym1'
        );
        expect(result.type).toBe(0);
    });

    // ============================================================================
    // Edge Cases
    // ============================================================================
    
    it('[边界] 单一产生式 S -> ε 应为Type 3', () => {
        const productions = P(['S -> ε']);
        const result = classifyGrammar(productions, vn(['S']), vt([]), 'S');
        expect(result.type).toBe(3);
    });

    it('[边界] 多字符单一产生式', () => {
        const productions = P(['Start -> terminal']);
        const result = classifyGrammar(
            productions,
            vn(['Start']),
            vt(['terminal']),
            'Start'
        );
        expect(result.type).toBe(3);
    });

    // ============================================================================
    // Complex Real-World Examples
    // ============================================================================
    
    it('[复杂] 简单英语语法片段', () => {
        const productions = P([
            'S -> NP VP',
            'NP -> Det N',
            'NP -> Det Adj N',
            'VP -> V NP',
            'Det -> the',
            'Det -> a',
            'Adj -> big',
            'N -> cat',
            'N -> dog',
            'V -> chases'
        ]);
        const result = classifyGrammar(
            productions,
            vn(['S', 'NP', 'VP', 'Det', 'Adj', 'N', 'V']),
            vt(['the', 'a', 'big', 'cat', 'dog', 'chases']),
            'S'
        );
        expect(result.type).toBe(2); // CFG
    });

    it('[复杂] 带下标的数学符号', () => {
        const productions = P([
            'S -> X_1 Y_1',
            'X_1 -> a',
            'Y_1 -> b'
        ]);
        const result = classifyGrammar(
            productions,
            vn(['S', 'X_1', 'Y_1']),
            vt(['a', 'b']),
            'S'
        );
        expect(result.type).toBe(2); // CFG
    });

    // ============================================================================
    // Regression Tests
    // ============================================================================
    
    it('[回归] 单字符: 右线性但包含非S的ε产生式', () => {
        const productions = P(['S -> a A', 'S -> b', 'A -> c', 'A -> ε']);
        const result = classifyGrammar(productions, vn(['S', 'A']), vt(['a', 'b', 'c']), 'S');
        expect(result.type).toBe(2);
    });

    it('[回归] 多字符: 混合线性', () => {
        const productions = P(['S -> term1 A', 'A -> B term2', 'B -> x']);
        const result = classifyGrammar(
            productions,
            vn(['S', 'A', 'B']),
            vt(['term1', 'term2', 'x']),
            'S'
        );
        expect(result.type).toBe(2);
    });

    it('[回归] 多字符: 验证符号独立性', () => {
        // 确保 "Det" 不会被分解为 'D', 'e', 't'
        const productions = P(['NP -> Det', 'Det -> the']);
        const result = classifyGrammar(
            productions,
            vn(['NP', 'Det']),
            vt(['the']),
            'NP'
        );
        expect(result.type).toBe(3); // 应为Type 3，不是Type 2
    });

    it('[回归] 多终结符串: 标准vs扩展形式', () => {
        // 多终结符串应为Type 3（扩展形式）
        const productions = P(['S -> a b c A', 'A -> d']);
        const result = classifyGrammar(
            productions,
            vn(['S', 'A']),
            vt(['a', 'b', 'c', 'd']),
            'S'
        );
        expect(result.type).toBe(3); // Type 3 扩展形式
    });

    it('[回归] 单终结符: 标准形式', () => {
        // 单终结符应为Type 3（标准形式）
        const productions = P(['S -> a A', 'A -> b']);
        const result = classifyGrammar(
            productions,
            vn(['S', 'A']),
            vt(['a', 'b']),
            'S'
        );
        expect(result.type).toBe(3); // Type 3 标准形式
    });
});

//=================================================================
// 4. 运行测试 (Run Tests)
//=================================================================
function runTests() {
    testCases.forEach(({ testName, fn }) => {
        try {
            fn();
            console.log(`  ✓ ${testName}`);
            passed++;
        } catch (e) {
            console.error(`  ✗ ${testName}`);
            console.error(e.message);
            failed++;
        }
    });
    console.log(`\n--- Summary ---`);
    console.log(`Total: ${passed + failed}, Passed: ${passed}, Failed: ${failed}`);
    if (failed > 0) {
        process.exit(1);
    }
}

runTests();
