import type { ReactNode } from "react"
import { Link } from "react-router-dom"
import { ArrowLeft } from "lucide-react"
import { cn } from "@/lib/utils"
import { buttonVariants } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

const DISPLAY_FONT =
  "'Wix Madefor Display', 'Inter Variable', system-ui, sans-serif"
const BODY_FONT = "'Radio Canada Big', 'Inter Variable', system-ui, sans-serif"

interface AuthShellProps {
  title: string
  description: string
  footerPrompt: string
  footerActionLabel: string
  footerActionTo: string
  children: ReactNode
}

export default function AuthShell({
  title,
  description,
  footerPrompt,
  footerActionLabel,
  footerActionTo,
  children,
}: AuthShellProps) {
  return (
    <>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link
        rel="preconnect"
        href="https://fonts.gstatic.com"
        crossOrigin="anonymous"
      />
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Radio+Canada+Big:wght@400;500;600;700&family=Wix+Madefor+Display:wght@500;600;700&display=swap"
        precedence="default"
      />

      <div
        style={{ fontFamily: BODY_FONT }}
        className="flex min-h-dvh flex-col bg-[#FAF9F7] text-[#0F172A] antialiased"
      >
        {/* Minimal Auth Header */}
        <header className="w-full px-4 py-4 sm:px-6 sm:py-5 lg:px-8">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
            <Link
              to="/"
              className="inline-flex items-center gap-2.5 rounded-[8px] focus-visible:ring-2 focus-visible:ring-[#B02700] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF9F7] focus-visible:outline-none"
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-[8px] bg-[#B02700] text-white shadow-xs">
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M4 7.5C4 6.11929 5.11929 5 6.5 5H17.5C18.8807 5 20 6.11929 20 7.5V9.5C18.6193 9.5 17.5 10.6193 17.5 12C17.5 13.3807 18.6193 14.5 20 14.5V16.5C20 17.8807 18.8807 19 17.5 19H6.5C5.11929 19 4 17.8807 4 16.5V14.5C5.38071 14.5 6.5 13.3807 6.5 12C6.5 10.6193 5.38071 9.5 4 9.5V7.5Z"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M9.5 9.5H14.5M9.5 14.5H12.5"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
              <span
                style={{ fontFamily: DISPLAY_FONT }}
                className="text-[22px] leading-7 font-bold tracking-[-0.02em] text-[#0F172A] sm:text-[24px]"
              >
                Evently
              </span>
            </Link>

            <Link
              to="/"
              className={cn(
                buttonVariants({ variant: "ghost", size: "sm" }),
                "group h-10 rounded-[8px] px-2.5 text-[14px] font-semibold text-[#475569] hover:bg-[#EFECE6]/70 hover:text-[#B02700] focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-[#B02700] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF9F7] motion-reduce:transition-none"
              )}
            >
              <ArrowLeft
                className="size-4 transition-transform duration-150 group-hover:-translate-x-0.5 motion-reduce:transition-none"
                aria-hidden="true"
              />
              <span>Back to home</span>
            </Link>
          </div>
        </header>

        {/* Centered Ticket-Pass Card */}
        <main className="flex flex-1 items-center justify-center px-4 pt-2 pb-10 sm:px-6 sm:py-12">
          <Card className="relative w-full max-w-[440px] gap-0 overflow-visible rounded-[20px] border border-[#E2E8F0] bg-white py-0 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_-16px_rgba(15,23,42,0.08)] ring-0">
            <CardHeader className="gap-1.5 rounded-t-[20px] px-5 pt-6 pb-0 sm:px-8 sm:pt-8">
              <CardTitle>
                <h1
                  style={{ fontFamily: DISPLAY_FONT }}
                  className="text-[26px] leading-[1.2] font-bold tracking-[-0.025em] text-[#0F172A] sm:text-[32px] sm:leading-[1.15]"
                >
                  {title}
                </h1>
              </CardTitle>
              <CardDescription className="text-[15px] leading-[22px] text-[#475569]">
                {description}
              </CardDescription>
            </CardHeader>

            <CardContent className="px-5 pt-6 pb-6 sm:px-8 sm:pb-7">
              {children}
            </CardContent>

            {/* Perforated Ticket-Stub Seam */}
            <CardFooter className="relative justify-center rounded-b-[20px] border-t border-dashed border-[#E2E8F0] px-5 py-4 text-center sm:px-8 sm:py-5 [.border-t]:pt-4 sm:[.border-t]:pt-5">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -top-2.5 -left-px h-5 w-2.5 rounded-r-full border-y border-r border-[#E2E8F0] bg-[#FAF9F7]"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute -top-2.5 -right-px h-5 w-2.5 rounded-l-full border-y border-l border-[#E2E8F0] bg-[#FAF9F7]"
              />

              <p className="text-[14px] leading-5 text-[#475569]">
                {footerPrompt}{" "}
                <Link
                  to={footerActionTo}
                  className="rounded-sm font-semibold text-[#B02700] underline-offset-4 transition-colors duration-150 hover:text-[#8A1C00] hover:underline focus-visible:ring-2 focus-visible:ring-[#B02700]/35 focus-visible:outline-none motion-reduce:transition-none"
                >
                  {footerActionLabel}
                </Link>
              </p>
            </CardFooter>
          </Card>
        </main>
      </div>
    </>
  )
}
