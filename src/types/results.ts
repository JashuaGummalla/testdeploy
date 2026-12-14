export interface CourseResult {
  courseCode: string;
  courseName: string;
  grade: string;
  credits: string;
  gradePoints: string;
  result: string;
}

export interface SemesterResultData {
  examTitle: string;
  hallticketNo: string;
  studentName: string;
  fatherName: string;
  sgpa: string;
  heldslno: string;
  sourceUrl: string;
  courses: CourseResult[];
  summary: {
    totalCourses: number;
    passedCourses: number;
    failedCourses: number;
    totalCredits: number;
    earnedCredits: number;
  };
}

export interface ResultsApiError {
  error: string;
  code: 'INVALID_INPUT' | 'NOT_FOUND' | 'UPSTREAM_ERROR';
  sourceUrl?: string;
}
