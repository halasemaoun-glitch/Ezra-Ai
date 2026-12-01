import {
  normalizeKnowledgeText,
  retrieveKnowledgeChunks,
  tokenizeKnowledgeText,
} from './knowledgeRetrieval.ts';
import type { KnowledgeDocumentRecord } from './knowledgeSync.ts';

const document = (id: string, name: string, content: string): KnowledgeDocumentRecord => ({
  id, name, content, sizeBytes: content.length,
  addedAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-11-02T00:00:00.000Z',
  deletedAt: null,
});

Deno.test('Arabic normalization matches alef variants, diacritics, and ta marbuta', () => {
  const normalized = normalizeKnowledgeText('إِنْتِفاخ اللثّة وآلام');
  if (normalized !== 'انتفاخ اللثه والام') throw new Error(`Unexpected Arabic normalization: ${normalized}`);
  const tokens = tokenizeKnowledgeText('ما هو التهاب اللثة؟');
  if (!tokens.includes('التهاب') || !tokens.includes('اللثه')) throw new Error('Arabic tokenization lost key terms');
});

Deno.test('retrieval ranks matching titles and relevant content above unrelated documents', () => {
  const docs = [
    document('a', 'دليل التهاب اللثة.pdf', 'تتضمن العلامات نزف اللثة واحمرارها وتراكم اللويحة الجرثومية.'),
    document('b', 'إدارة الملفات.docx', 'خطوات تنظيم المجلدات والنسخ الاحتياطي.'),
  ];
  const result = retrieveKnowledgeChunks(docs, 'ما علاج التهاب اللثه والنزف؟');
  if (result.length === 0 || result[0].document.id !== 'a') throw new Error('Relevant dental source was not ranked first');
});

Deno.test('retrieval selects matching chunks from long books within a strict context budget', () => {
  const filler = 'مقدمة عامة ومعلومات تاريخية لا ترتبط بالسؤال. '.repeat(45);
  const relevant = 'التهاب اللب غير العكوس يسبب ألماً عفوياً وقد يستمر بعد زوال المنبه. ';
  const content = [filler, relevant.repeat(12), filler].join('\n');
  const result = retrieveKnowledgeChunks([document('book', 'كتاب علاج الجذور.pdf', content)], 'التهاب اللب غير العكوس', {
    maxChunkCharacters: 500, maxTotalCharacters: 650,
  });
  if (!result.length || !result.some(item => item.text.includes('غير العكوس'))) throw new Error('Relevant long-book section was not retrieved');
  if (result.reduce((sum, item) => sum + item.text.length + item.document.name.length + 24, 0) > 650) {
    throw new Error('Retrieved context exceeded the configured character budget');
  }
});

Deno.test('deleted documents are never retrieved and empty queries return no chunks', () => {
  const deleted = { ...document('gone', 'Old.pdf', 'enamel anatomy'), deletedAt: '2026-11-03T00:00:00.000Z' };
  if (retrieveKnowledgeChunks([deleted], 'enamel').length !== 0) throw new Error('Deleted source was retrieved');
  if (retrieveKnowledgeChunks([document('x', 'x.txt', 'enamel anatomy')], 'من في هل').length !== 0) {
    throw new Error('Stop-word-only query should not retrieve content');
  }
});

Deno.test('retrieval still supplies a source excerpt when the question uses different wording', () => {
  const docs = [
    document('source', 'ملاحظات المحاضرة.pdf', 'تتكون المادة من طبقات متعددة وتؤدي وظيفة الحماية والدعم.'),
  ];
  const result = retrieveKnowledgeChunks(docs, 'اشرح لي دور هذا الجزء في الجسم');
  if (!result.length || result[0].document.id !== 'source') {
    throw new Error('A source document was silently omitted when lexical terms did not match');
  }
});

Deno.test('fallback samples long documents beyond the opening page when wording does not match', () => {
  const filler = 'مقدمة عامة لا تحتوي على مصطلحات السؤال. '.repeat(140);
  const important = 'المعلومة المطلوبة: الرقم المرجعي هو 7842 ويظهر في نهاية الفصل.';
  const docs = [document('long-source', 'كتاب.pdf', [filler, filler, important].join('\n'))];
  const result = retrieveKnowledgeChunks(docs, 'ما الرمز المختلف تماماً؟');
  if (!result.some(item => item.text.includes('7842'))) {
    throw new Error('Fallback context did not sample later sections of the document');
  }
});

Deno.test('retrieval rewards chunks that cover more of the query', () => {
  const docs = [
    document('single', 'معلومة.pdf', 'الجيميل تطبيق بريد إلكتروني.'),
    document('multi', 'دليل تسجيل الدخول إلى Gmail.pdf', 'افتح تطبيق Gmail ثم ادخل إلى حسابك بالبريد وكلمة المرور.'),
  ];
  const result = retrieveKnowledgeChunks(docs, 'كيف ادخل الى جيميل حسابي بالبريد');
  if (!result.length || result[0].document.id !== 'multi') {
    throw new Error('Knowledge ranking did not prioritize a source covering more query terms');
  }
});
