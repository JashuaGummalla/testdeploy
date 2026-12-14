import express from 'express';
import * as cheerio from 'cheerio';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { CourseResult, SemesterResultData } from './src/types/results.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_RESULTS_BASE = 'https://info.aec.edu.in/UnivExams/Results';
const ROLLNO_PATTERN = /^[A-Za-z0-9]{4,20}$/;
const HELDSLNO_PATTERN = /^\d{1,6}$/;

function cleanText(value: string): string {
  return value.replace(/\s+/g, ' ').trim();
}

function parseResultsHtml(html: string, rollno: string, heldslno: string, sourceUrl: string): {
  data?: SemesterResultData;
  message?: string;
} {
  const $ = cheerio.load(html);

  const messageText = cleanText($('.message').first().text());
  if (messageText) {
    return { message: messageText };
  }

  const examTitle = cleanText($('.card-title h3').first().text()) || cleanText($('.card-header').first().text());
  const tables = $('table.result-table');

  if (tables.length < 2) {
    return { message: 'No examination results found.' };
  }

  const infoMap = new Map<string, string>();
  tables
    .eq(0)
    .find('tr')
    .each((_, row) => {
      const cells = $(row)
        .find('td')
        .map((__, td) => cleanText($(td).text()))
        .get()
        .filter((text) => text !== ':' && text.length > 0);

      for (let i = 0; i < cells.length - 1; i += 2) {
        const key = cells[i].toLowerCase().replace(/[:.]/g, '').trim();
        const val = cells[i + 1];
        if (key && val) {
          infoMap.set(key, val);
        }
      }
    });

  const hallticketNo = infoMap.get('hallticket no') || infoMap.get('roll no') || rollno;
  const studentName = infoMap.get('student name') || '—';
  const fatherName = infoMap.get('father name') || '—';
  const sgpa = infoMap.get('sgpa') || '—';

  const courses: CourseResult[] = [];
  tables
    .eq(1)
    .find('tbody tr')
    .each((_, row) => {
      const cols = $(row)
        .find('td')
        .map((__, td) => cleanText($(td).text()))
        .get();

      if (cols.length >= 6) {
        courses.push({
          courseCode: cols[0],
          courseName: cols[1],
          grade: cols[2],
          credits: cols[3],
          gradePoints: cols[4],
          result: cols[5],
        });
      }
    });

  if (courses.length === 0) {
    return { message: 'No examination results found.' };
  }

  let passedCourses = 0;
  let failedCourses = 0;
  let totalCredits = 0;
  let earnedCredits = 0;

  for (const course of courses) {
    const creditsNum = Number.parseFloat(course.credits);
    const validCredits = Number.isFinite(creditsNum) ? creditsNum : 0;
    totalCredits += validCredits;

    const status = course.result.toUpperCase();
    if (status === 'P' || status === 'PASS') {
      passedCourses += 1;
      earnedCredits += validCredits;
    } else {
      failedCourses += 1;
    }
  }

  return {
    data: {
      examTitle: examTitle || 'Semester Examination Results',
      hallticketNo,
      studentName,
      fatherName,
      sgpa,
      heldslno,
      sourceUrl,
      courses,
      summary: {
        totalCourses: courses.length,
        passedCourses,
        failedCourses,
        totalCredits: Number(totalCredits.toFixed(1)),
        earnedCredits: Number(earnedCredits.toFixed(1)),
      },
    },
  };
}

async function startServer(): Promise<void> {
  const app = express();
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  app.get('/api/results', async (req, res) => {
    const rawRollno = typeof req.query.rollno === 'string' ? req.query.rollno.trim().toUpperCase() : '';
    const rawHeldslno = typeof req.query.heldslno === 'string' ? req.query.heldslno.trim() : '82';

    if (!ROLLNO_PATTERN.test(rawRollno)) {
      res.status(400).json({
        error: 'Please enter a valid roll number (4 to 20 letters or numbers).',
        code: 'INVALID_INPUT',
      });
      return;
    }

    if (!HELDSLNO_PATTERN.test(rawHeldslno)) {
      res.status(400).json({
        error: 'Exam session ID must be a numeric code (e.g. 82).',
        code: 'INVALID_INPUT',
      });
      return;
    }

    const upstreamUrl = new URL(ALLOWED_RESULTS_BASE);
    upstreamUrl.searchParams.set('rollno', rawRollno);
    upstreamUrl.searchParams.set('heldslno', rawHeldslno);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 12000);

    try {
      const response = await fetch(upstreamUrl.toString(), {
        method: 'GET',
        signal: controller.signal,
        headers: {
          Accept: 'text/html,application/xhtml+xml',
          'User-Agent': 'Mozilla/5.0 (compatible; AECResultsViewer/1.0)',
        },
      });

      if (!response.ok) {
        res.status(502).json({
          error: `University portal returned status ${response.status}. Please try again shortly.`,
          code: 'UPSTREAM_ERROR',
          sourceUrl: upstreamUrl.toString(),
        });
        return;
      }

      const html = await response.text();
      const parsed = parseResultsHtml(html, rawRollno, rawHeldslno, upstreamUrl.toString());

      if (!parsed.data) {
        res.status(404).json({
          error: parsed.message || 'No examination results found for this roll number.',
          code: 'NOT_FOUND',
          sourceUrl: upstreamUrl.toString(),
        });
        return;
      }

      res.json(parsed.data);
    } catch (error) {
      const isTimeout = error instanceof Error && error.name === 'AbortError';
      res.status(504).json({
        error: isTimeout
          ? 'The university results server took too long to respond. Please try again.'
          : 'Unable to reach the university results server right now.',
        code: 'UPSTREAM_ERROR',
        sourceUrl: upstreamUrl.toString(),
      });
    } finally {
      clearTimeout(timeoutId);
    }
  });

  if (isProd) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
