// GCC helpers that competitive programmers use and Clang's library lacks.
#pragma once
#include <type_traits>
namespace std {
template <class T> constexpr T __gcd(T a, T b) { return b == 0 ? a : __gcd(b, T(a % b)); }
constexpr int __lg(int n) { return 31 - __builtin_clz((unsigned)n); }
constexpr int __lg(unsigned n) { return 31 - __builtin_clz(n); }
constexpr long long __lg(long long n) { return 63 - __builtin_clzll((unsigned long long)n); }
constexpr long long __lg(unsigned long long n) { return 63 - __builtin_clzll(n); }
}
