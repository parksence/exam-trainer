import type { CodeLanguage } from '../types/exam.ts'

export type TokenType = 'plain' | 'keyword' | 'string' | 'comment' | 'number'
export interface CodeToken {
  type: TokenType
  text: string
}

const words = (list: string) => new Set(list.split(' '))

const KEYWORDS: Record<CodeLanguage, Set<string>> = {
  c: words(
    'auto break case char const continue default do double else enum extern float for goto if int long register return short signed sizeof static struct switch typedef union unsigned void volatile while NULL',
  ),
  java: words(
    'abstract boolean break byte case catch char class const continue default do double else enum extends final finally float for if implements import instanceof int interface long native new package private protected public return short static super switch synchronized this throw throws try var void volatile while true false null String',
  ),
  python: words(
    'and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield True False None self print range len',
  ),
  sql: words(
    'select from where group by having order asc desc distinct as and or not in exists any all between like is null join inner left right full outer cross on union intersect except insert into values update set delete create alter drop truncate table view index grant revoke to with option cascade restrict commit rollback savepoint count sum avg min max coalesce case when then else end primary foreign key references unique check default constraint int integer char varchar',
  ),
}

const C_LIKE =
  /(?<comment>\/\/[^\n]*|\/\*[\s\S]*?(?:\*\/|(?![\s\S])))|(?<string>"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?)|(?<directive>^[ \t]*#[ \t]*\w+)|(?<number>\b(?:0[xX][\da-fA-F]+|\d+(?:\.\d+)?)[a-zA-Z]*\b)|(?<word>[A-Za-z_]\w*)/gm

const PATTERNS: Record<CodeLanguage, RegExp> = {
  c: C_LIKE,
  java: C_LIKE,
  python:
    /(?<comment>#[^\n]*)|(?<string>[rfbuRFBU]{0,2}(?:"""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$)|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?))|(?<number>\b(?:0[xX][\da-fA-F]+|\d+(?:\.\d+)?)\b)|(?<word>[A-Za-z_]\w*)/g,
  sql: /(?<comment>--[^\n]*|\/\*[\s\S]*?(?:\*\/|$))|(?<string>'(?:''|[^'])*'?|"[^"]*"?)|(?<number>\b\d+(?:\.\d+)?\b)|(?<word>[A-Za-z_]\w*)/g,
}

function classify(groups: Record<string, string | undefined>, language: CodeLanguage): TokenType {
  if (groups.comment !== undefined) return 'comment'
  if (groups.string !== undefined) return 'string'
  if (groups.directive !== undefined) return 'keyword'
  if (groups.number !== undefined) return 'number'
  const word = groups.word ?? ''
  return KEYWORDS[language].has(language === 'sql' ? word.toLowerCase() : word) ? 'keyword' : 'plain'
}

/** 코드를 줄별 토큰으로 나눈다. 토큰을 이어 붙이면 원래 코드와 같다. */
export function highlight(code: string, language: CodeLanguage): CodeToken[][] {
  const lines: CodeToken[][] = [[]]
  const push = (type: TokenType, text: string) => {
    text.split('\n').forEach((part, i) => {
      if (i > 0) lines.push([])
      if (part === '') return
      const line = lines.at(-1)!
      const previous = line.at(-1)
      if (previous?.type === type) previous.text += part
      else line.push({ type, text: part })
    })
  }

  let last = 0
  for (const match of code.matchAll(PATTERNS[language])) {
    push('plain', code.slice(last, match.index))
    push(classify(match.groups ?? {}, language), match[0])
    last = match.index + match[0].length
  }
  push('plain', code.slice(last))
  return lines
}
