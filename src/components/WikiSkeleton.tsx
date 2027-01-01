import React from "react";
import { motion } from "motion/react";

function ShimmerBlock({ className = "" }: { className?: string }) {
  return (
    <div
      className={`relative overflow-hidden rounded-lg bg-secondary/50 border border-border/40 ${className}`}
    >
      <div className="absolute inset-0 -translate-x-full animate-[aaaShimmer_1.6s_infinite] bg-gradient-to-r from-transparent via-primary/[0.1] to-transparent" />
    </div>
  );
}

export function PageSkeleton() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
      className="p-6 lg:p-8 max-w-[1100px] mx-auto space-y-6"
    >
      <div className="h-[2px] w-full overflow-hidden rounded-full bg-white/[0.05]">
        <motion.div
          initial={{ x: "-100%" }}
          animate={{ x: "100%" }}
          transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }}
          className="h-full w-1/2 bg-gradient-to-r from-transparent via-primary to-transparent"
        />
      </div>
      <div className="flex items-center justify-between gap-4">
        <ShimmerBlock className="h-8 w-56 rounded-xl" />
        <ShimmerBlock className="h-8 w-28 rounded-xl" />
      </div>
      <ShimmerBlock className="h-44 w-full rounded-2xl" />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <ShimmerBlock className="h-52 rounded-xl" />
        <ShimmerBlock className="h-52 rounded-xl" />
        <ShimmerBlock className="h-52 rounded-xl" />
      </div>
    </motion.div>
  );
}

export function ArticleSkeleton() {
  return (
    <div className="p-6 lg:p-8 space-y-8 max-w-[1100px] mx-auto">
      <div className="flex items-center justify-between pb-4 border-b border-border/40">
        <ShimmerBlock className="h-5 w-64" />
        <div className="flex gap-2">
          <ShimmerBlock className="h-8 w-28" />
          <ShimmerBlock className="h-8 w-28" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        <div className="lg:col-span-2 space-y-6">
          <div className="space-y-3">
            <ShimmerBlock className="h-5 w-28 rounded-full" />
            <ShimmerBlock className="h-10 w-3/4 rounded-xl" />
            <ShimmerBlock className="h-16 w-full rounded-xl" />
          </div>
          <ShimmerBlock className="h-24 w-full rounded-2xl" />
          <div className="space-y-3">
            <ShimmerBlock className="h-6 w-48" />
            <ShimmerBlock className="h-4 w-full" />
            <ShimmerBlock className="h-4 w-11/12" />
            <ShimmerBlock className="h-4 w-4/5" />
          </div>
          <div className="space-y-3">
            <ShimmerBlock className="h-6 w-56" />
            <ShimmerBlock className="h-4 w-full" />
            <ShimmerBlock className="h-4 w-10/12" />
          </div>
        </div>

        <div className="space-y-5">
          <div className="rounded-2xl border border-border/60 bg-card/60 overflow-hidden p-4 space-y-4">
            <ShimmerBlock className="h-6 w-2/3 mx-auto" />
            <ShimmerBlock className="h-60 w-full rounded-xl" />
            <div className="space-y-2.5">
              <ShimmerBlock className="h-8 w-full" />
              <ShimmerBlock className="h-8 w-full" />
              <ShimmerBlock className="h-8 w-full" />
              <ShimmerBlock className="h-8 w-full" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function CategorySkeleton() {
  return (
    <div className="p-6 lg:p-8 space-y-8 max-w-[1200px] mx-auto">
      <ShimmerBlock className="h-44 w-full rounded-2xl" />
      <div className="flex gap-2">
        <ShimmerBlock className="h-9 w-28 rounded-lg" />
        <ShimmerBlock className="h-9 w-28 rounded-lg" />
        <ShimmerBlock className="h-9 w-28 rounded-lg" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {Array.from({ length: 6 }).map((_, idx) => (
          <ShimmerBlock key={idx} className="h-64 rounded-xl" />
        ))}
      </div>
    </div>
  );
}
