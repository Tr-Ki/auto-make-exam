"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { Check, Minus, Sparkles } from "lucide-react";

const TIERS = [
  {
    name: "Free",
    desc: "Hoàn hảo cho cá nhân thử nghiệm",
    monthly: 0,
    yearly: 0,
    cta: "Bắt đầu miễn phí",
    href: "/studio",
    highlight: false,
    credits: "10",
    classes: "1",
    tasks: "5",
    storage: "200 MB",
  },
  {
    name: "Pro",
    desc: "Cho giáo viên chuyên nghiệp",
    monthly: 200000,
    yearly: 125000,
    cta: "Nâng cấp Pro",
    href: "/studio",
    highlight: true,
    credits: "200",
    classes: "5",
    tasks: "100",
    storage: "2 GB",
  },
  {
    name: "Business",
    desc: "Cho nhóm giáo viên & trung tâm",
    monthly: 400000,
    yearly: 250000,
    cta: "Chọn Business",
    href: "/studio",
    highlight: false,
    credits: "500",
    classes: "10",
    tasks: "300",
    storage: "5 GB",
  },
  {
    name: "Enterprise",
    desc: "Cho trường học & tổ chức lớn",
    monthly: 800000,
    yearly: 500000,
    cta: "Liên hệ tư vấn",
    href: "/studio",
    highlight: false,
    credits: "1.200",
    classes: "20+",
    tasks: "Không giới hạn",
    storage: "20 GB",
  },
];

const FEATURE_ROWS = [
  { label: "Theo dõi tiến độ & phổ điểm", values: [true, true, true, true] },
  { label: "Xuất đề Word / PDF chuyên nghiệp", values: [false, true, true, true] },
  { label: "Đồng giảng dạy (Co-teaching)", values: [false, true, true, true] },
  { label: "Gỡ nhãn AI tạo cho đề thi", values: [false, true, true, true] },
  { label: "Gia sư AI Socratic cho học sinh", values: [false, true, true, true] },
  { label: "Sao chép & tùy biến đề của giáo viên khác", values: [false, true, true, true] },
];

function formatVnd(amount: number): string {
  if (amount === 0) return "0 ₫";
  return amount.toLocaleString("vi-VN") + " ₫";
}

export default function PricingPage() {
  const [yearly, setYearly] = useState(true);

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-12 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-300 bg-amber-50 px-4 py-1 text-xs font-semibold text-amber-900">
            <Sparkles className="h-3.5 w-3.5 text-amber-600" />
            Ưu đãi theo năm: Tiết kiệm đến 50%
          </div>
          <h1 className="mt-4 text-3xl font-bold text-slate-900 sm:text-4xl">
            Bảng giá minh bạch cho giáo viên & nhà trường
          </h1>
          <p className="mt-3 text-sm text-slate-600 sm:text-base">
            Bắt đầu miễn phí ngay hôm nay. Nâng cấp khi cần hạn mức Credit AI và xuất bản quy mô lớn.
          </p>

          {/* Toggle */}
          <div className="mt-7 inline-flex items-center gap-3 rounded-full border border-slate-200 bg-white p-1.5 shadow-xs">
            <button
              type="button"
              onClick={() => setYearly(false)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                !yearly
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Hàng tháng
            </button>
            <button
              type="button"
              onClick={() => setYearly(true)}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
                yearly
                  ? "bg-blue-600 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Hàng năm (-50%)
            </button>
          </div>
        </div>

        {/* Tier cards */}
        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
          {TIERS.map((tier) => {
            const price = yearly ? tier.yearly : tier.monthly;
            return (
              <div
                key={tier.name}
                className={`relative flex flex-col justify-between rounded-2xl border bg-white p-6 shadow-xs ${
                  tier.highlight
                    ? "border-blue-600 ring-2 ring-blue-600/20"
                    : "border-slate-200"
                }`}
              >
                {tier.highlight && (
                  <span className="absolute -top-3 left-6 rounded-full bg-blue-600 px-3 py-0.5 text-[11px] font-bold text-white">
                    Phổ biến nhất
                  </span>
                )}

                <div>
                  <h2 className="text-lg font-bold text-slate-900">{tier.name}</h2>
                  <p className="mt-1 text-xs text-slate-500">{tier.desc}</p>

                  <div className="mt-5 flex items-baseline gap-1">
                    <span className="font-mono text-2xl font-bold text-slate-900">
                      {formatVnd(price)}
                    </span>
                    <span className="text-xs text-slate-500">/tháng</span>
                  </div>

                  <dl className="mt-6 space-y-2.5 border-t border-slate-100 pt-4 text-xs">
                    <div className="flex justify-between">
                      <dt className="text-slate-500">Credits AI / tháng</dt>
                      <dd className="font-mono font-semibold text-slate-900">
                        {tier.credits}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-500">Số lớp học</dt>
                      <dd className="font-mono font-semibold text-slate-900">
                        {tier.classes}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-500">Giới hạn nhiệm vụ</dt>
                      <dd className="font-mono font-semibold text-slate-900">
                        {tier.tasks}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-500">Dung lượng tài liệu</dt>
                      <dd className="font-mono font-semibold text-slate-900">
                        {tier.storage}
                      </dd>
                    </div>
                  </dl>
                </div>

                <Link
                  href={tier.href}
                  className={`mt-6 inline-flex w-full items-center justify-center rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                    tier.highlight
                      ? "bg-blue-600 text-white hover:bg-blue-700"
                      : "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
                  }`}
                >
                  {tier.cta}
                </Link>
              </div>
            );
          })}
        </div>

        {/* Comparison Table */}
        <div className="mt-14 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50">
              <tr>
                <th className="px-6 py-4 font-bold text-slate-900">
                  So sánh tính năng chi tiết
                </th>
                {TIERS.map((t) => (
                  <th
                    key={t.name}
                    className="px-4 py-4 text-center font-bold text-slate-900"
                  >
                    {t.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {FEATURE_ROWS.map((row) => (
                <tr key={row.label}>
                  <td className="px-6 py-3.5 text-slate-700">{row.label}</td>
                  {row.values.map((has, idx) => (
                    <td key={idx} className="px-4 py-3.5 text-center">
                      {has ? (
                        <Check className="mx-auto h-4 w-4 text-emerald-600" />
                      ) : (
                        <Minus className="mx-auto h-4 w-4 text-slate-300" />
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>

      <Footer />
    </div>
  );
}
