export type Language = 'cpp' | 'python';
export type CppVersion = 'C++11' | 'C++17' | 'C++20' | 'C++23';
export type PythonVersion = 'CPython3' | 'PyPy3';
export type Version = CppVersion | PythonVersion;

export interface LanguageInfo {
  name: string;
  // The name in the language list of the CSES submit form.
  csesName: string;
  extension: string;
}
