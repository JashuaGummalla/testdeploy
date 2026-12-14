import { Check, CheckCircle2, Copy, ExternalLink, Printer, XCircle } from 'lucide-react';
import { useState } from 'react';
import type { SemesterResultData } from '../types/results';

interface ResultSheetProps {
  data: SemesterResultData;
}

function formatResultStatus(rawResult: string): {
  label: string;
  isPass: boolean;
} {
  const normalized = rawResult.trim().toUpperCase();
  if (normalized === 'P' || normalized === 'PASS') {
    return { label: 'Pass', isPass: true };
  }
  if (normalized === 'F' || normalized === 'FAIL') {
    return { label: 'Fail', isPass: false };
  }
  if (normalized === 'AB' || normalized === 'ABSENT') {
    return { label: 'Absent', isPass: false };
  }
  return { label: rawResult || '—', isPass: false };
}

export function ResultSheet({ data }: ResultSheetProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(data.sourceUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <section
      id="marksheet"
      aria-label="Semester Examination Marksheet"
      className="bg-white border border-slate-200 rounded-2xl shadow-xs overflow-hidden print-sheet"
    >
      {/* Exam Header */}
      <div className="px-5 py-5 sm:px-8 sm:py-6 border-b border-slate-200 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
            {data.examTitle}
          </h2>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-slate-500">
            <span className="font-mono tabular-nums text-slate-700 font-medium">
              {data.hallticketNo}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">Session {data.heldslno}</span>
            <span aria-hidden="true">·</span>
            <span>Aditya Exam Cell</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 no-print shrink-0">
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                <span>Link Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4 text-slate-500" aria-hidden="true" />
                <span>Copy Link</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Printer className="w-4 h-4 text-slate-500" aria-hidden="true" />
            <span>Print</span>
          </button>

          <a
            href={data.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 text-sm font-medium text-[#0F4C81] bg-[#0F4C81]/5 border border-[#0F4C81]/20 rounded-xl hover:bg-[#0F4C81]/10 transition-colors whitespace-nowrap shrink-0"
          >
            <span>Source Page</span>
            <ExternalLink className="w-4 h-4" aria-hidden="true" />
          </a>
        </div>
      </div>

      {/* Student Identity & SGPA Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border-b border-slate-200 bg-slate-50/40">
        <div className="px-5 py-4 sm:px-6 sm:py-5">
          <div className="text-xs font-medium text-slate-500">Hallticket No.</div>
          <div className="mt-1 text-base sm:text-lg font-bold font-mono tabular-nums text-slate-900 tracking-wide">
            {data.hallticketNo}
          </div>
        </div>

        <div className="px-5 py-4 sm:px-6 sm:py-5 sm:border-t-0">
          <div className="text-xs font-medium text-slate-500">Student Name</div>
          <div className="mt-1 text-sm sm:text-base font-semibold text-slate-900 break-words">
            {data.studentName}
          </div>
        </div>

        <div className="px-5 py-4 sm:px-6 sm:py-5 sm:border-t lg:border-t-0 border-slate-200">
          <div className="text-xs font-medium text-slate-500">Father Name</div>
          <div className="mt-1 text-sm sm:text-base font-medium text-slate-800 break-words">
            {data.fatherName}
          </div>
        </div>

        <div className="px-5 py-4 sm:px-6 sm:py-5 sm:border-t lg:border-t-0 border-slate-200 flex items-center justify-between lg:block">
          <div>
            <div className="text-xs font-medium text-slate-500">Semester GPA (SGPA)</div>
            <div className="mt-1 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#0F4C81]">
              {data.sgpa}
            </div>
          </div>
          <div className="mt-0 lg:mt-1 text-xs font-mono tabular-nums text-slate-600 text-right lg:text-left">
            {data.summary.passedCourses}/{data.summary.totalCourses} Passed ·{' '}
            {data.summary.earnedCredits.toFixed(1)} Cr
          </div>
        </div>
      </div>

      {/* Desktop / Laptop Table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-semibold text-slate-600">
              <th scope="col" className="py-3.5 pl-8 pr-4 whitespace-nowrap">
                Course Code
              </th>
              <th scope="col" className="py-3.5 px-4">
                Course Name
              </th>
              <th scope="col" className="py-3.5 px-4 text-center whitespace-nowrap">
                Grade
              </th>
              <th scope="col" className="py-3.5 px-4 text-right whitespace-nowrap">
                Credits
              </th>
              <th scope="col" className="py-3.5 px-4 text-right whitespace-nowrap">
                Grade Points
              </th>
              <th scope="col" className="py-3.5 pl-4 pr-8 text-right whitespace-nowrap">
                Result
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-sm">
            {data.courses.map((course) => {
              const status = formatResultStatus(course.result);
              return (
                <tr
                  key={`${course.courseCode}-${course.courseName}`}
                  className="hover:bg-slate-50/80 transition-colors"
                >
                  <td className="py-4 pl-8 pr-4 font-mono tabular-nums font-medium text-slate-700 whitespace-nowrap">
                    {course.courseCode}
                  </td>
                  <td className="py-4 px-4 font-medium text-slate-900">
                    {course.courseName}
                  </td>
                  <td className="py-4 px-4 text-center font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap">
                    {course.grade}
                  </td>
                  <td className="py-4 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                    {course.credits}
                  </td>
                  <td className="py-4 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                    {course.gradePoints}
                  </td>
                  <td className="py-4 pl-4 pr-8 text-right whitespace-nowrap">
                    <span
                      className={`inline-flex items-center justify-end gap-1.5 font-semibold ${
                        status.isPass ? 'text-emerald-700' : 'text-red-700'
                      }`}
                    >
                      {status.isPass ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      ) : (
                        <XCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                      )}
                      <span>{status.label}</span>
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Touch-Friendly Course List */}
      <div className="md:hidden divide-y divide-slate-200">
        {data.courses.map((course) => {
          const status = formatResultStatus(course.result);
          return (
            <div
              key={`${course.courseCode}-${course.courseName}`}
              className="px-5 py-4 space-y-2.5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-slate-900 leading-snug">
                    {course.courseName}
                  </div>
                  <div className="mt-0.5 text-xs font-mono tabular-nums text-slate-500">
                    {course.courseCode}
                  </div>
                </div>
                <span
                  className={`inline-flex items-center gap-1 text-xs font-semibold shrink-0 pt-0.5 ${
                    status.isPass ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {status.isPass ? (
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <XCircle className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>{status.label}</span>
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1 text-xs">
                <div>
                  <span className="text-slate-500 block">Grade</span>
                  <span className="font-mono tabular-nums font-bold text-slate-900 text-sm">
                    {course.grade}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Credits</span>
                  <span className="font-mono tabular-nums font-medium text-slate-800 text-sm">
                    {course.credits}
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-slate-500 block">Grade Pts</span>
                  <span className="font-mono tabular-nums font-medium text-slate-800 text-sm">
                    {course.gradePoints}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Transcript Summary Footer */}
      <div className="px-5 py-4 sm:px-8 bg-slate-50/70 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs sm:text-sm text-slate-600">
        <div className="font-mono tabular-nums">
          Total Courses: <strong className="text-slate-900">{data.summary.totalCourses}</strong>
          <span className="mx-2 text-slate-300" aria-hidden="true">
            |
          </span>
          Total Credits: <strong className="text-slate-900">{data.summary.totalCredits.toFixed(1)}</strong>
        </div>
        <div
          className={`font-semibold ${
            data.summary.failedCourses === 0 ? 'text-emerald-700' : 'text-red-700'
          }`}
        >
          {data.summary.failedCourses === 0
            ? 'Status: All Subjects Passed'
            : `Status: ${data.summary.failedCourses} Subject(s) Not Cleared`}
        </div>
      </div>
    </section>
  );
}
