"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpenCheck, KeyRound, Menu, PenTool, X } from "lucide-react";

const NAV_LINKS = [
  { href: "/#platform", label: "Nền tảng" },
  { href: "/question-types", label: "13 dạng câu hỏi" },
  { href: "/exam-library", label: "Kho đề thi" },
  { href: "/pricing", label: "Bảng giá" },
  { href: "/studio", label: "Bàn soạn bài" },
];

export function Navbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const isOnStudio = pathname?.startsWith("/studio");

  return (
    <header className="sticky top-0 z-40 border-b border-[#DCE2EC] bg-[#F4F6F9]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2.5 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="inline-flex min-h-[44px] items-center gap-2.5 rounded-lg px-1 font-bold tracking-tight text-[#1B2B5B]"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#17352E] text-white">
            <BookOpenCheck className="h-5 w-5" />
          </span>
          <span className="text-[17px]">
            EduExam<span className="text-[#243B9A]">.ai</span>
          </span>
        </Link>

        <nav
          aria-label="Điều hướng chính"
          className="hidden items-center gap-6 lg:flex"
        >
          {NAV_LINKS.map((item) => {
            const active =
              item.href !== "/#platform" && pathname?.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-[44px] items-center whitespace-nowrap rounded-lg px-2 text-[15px] font-medium transition-colors duration-150 ${
                  active
                    ? "font-semibold text-[#17352E] underline decoration-[#17352E] decoration-2 underline-offset-8"
                    : "text-[#3B4A6B] hover:text-[#1B2B5B]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2.5 lg:flex">
          <Link
            href="/exam/code-entry"
            className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-lg border border-[#CBD4E1] bg-white px-4 py-2 text-[15px] font-medium text-[#1B2B5B] transition-colors duration-150 hover:border-[#94A3B8] hover:bg-slate-50"
          >
            <KeyRound className="h-4 w-4 text-[#475569]" />
            Vào thi bằng mã
          </Link>
          {!isOnStudio && (
            <Link
              href="/studio"
              className="inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-lg bg-[#243B9A] px-4 py-2 text-[15px] font-semibold text-white transition-colors duration-150 hover:bg-[#1B2B5B]"
            >
              <PenTool className="h-4 w-4" />
              Mở bàn soạn bài
            </Link>
          )}
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? "Đóng menu" : "Mở menu"}
          aria-expanded={open}
          className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[#CBD4E1] bg-white text-[#1B2B5B] lg:hidden"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-[#DCE2EC] bg-white px-4 py-3 lg:hidden">
          <nav aria-label="Điều hướng di động" className="flex flex-col gap-1">
            {NAV_LINKS.map((item) => {
              const active =
                item.href !== "/#platform" && pathname?.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  aria-current={active ? "page" : undefined}
                  className={`inline-flex min-h-[44px] items-center rounded-lg px-3 text-[15px] font-medium ${
                    active
                      ? "bg-[#17352E]/10 font-semibold text-[#17352E]"
                      : "text-[#1B2B5B] hover:bg-[#F4F6F9]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            <hr className="my-2 border-[#DCE2EC]" />
            <Link
              href="/exam/code-entry"
              onClick={() => setOpen(false)}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#CBD4E1] bg-white px-4 text-[15px] font-medium text-[#1B2B5B]"
            >
              <KeyRound className="h-4 w-4" />
              Vào thi bằng mã
            </Link>
            {!isOnStudio && (
              <Link
                href="/studio"
                onClick={() => setOpen(false)}
                className="mt-1 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#243B9A] px-4 text-[15px] font-semibold text-white"
              >
                <PenTool className="h-4 w-4" />
                Mở bàn soạn bài
              </Link>
            )}
          </nav>
        </div>
      )}
    </header>
  );
}
