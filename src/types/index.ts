export type Priority = 'important-urgent' | 'urgent' | 'important' | 'none';

export interface Schedule {
  id: string;
  title: string;
  memo?: string;
  priority: Priority;
  date: string;
}

export interface Student {
  id: string;
  name: string;
  grade: number;
  class: number;
  number: number;
}

export interface User {
  schoolName: string;
  teacherName: string;
  role: string;
}
