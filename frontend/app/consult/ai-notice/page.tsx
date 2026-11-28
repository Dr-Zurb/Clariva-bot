"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";

import { ClinicalAiJoinNotice } from "@/components/clinical-ai/ClinicalAiJoinNotice";

function NoticeBody(): JSX.Element {
  const searchParams = useSearchParams();
  const token = searchParams?.get("token") ?? "";
  const raw = searchParams?.get("capture");
  const capture = raw === "qr" || raw === "link" ? raw : "link";

  return (
    <div className="flex min-h-screen items-start justify-center bg-gray-50 p-4">
      <div className="w-full max-w-lg">
        <ClinicalAiJoinNotice token={token} capture={capture} />
      </div>
    </div>
  );
}

/** In-clinic link or QR. Same notice as the video join page. `?token=&capture=link|qr`. */
export default function ClinicalAiNoticePage(): JSX.Element {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-gray-50">
          <p className="text-gray-600">Loading…</p>
        </div>
      }
    >
      <NoticeBody />
    </Suspense>
  );
}
