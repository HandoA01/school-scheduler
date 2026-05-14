export type Category = 'counseling' | 'meeting' | 'donation';

export interface Schedule {
  id: string;
  title: string;
  date: string;
  category: Category;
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