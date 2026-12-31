"use client";

import React, { useEffect, useRef, useState } from "react";
import { X, FileText, Layers, Database } from "lucide-react";
import type { CanvasCreateInput, CanvasType, UmlSubtype } from "@trace/shared";
import type { WorkspaceProject } from "./types";
import { RoughBox } from "./RoughBox";
import { SpiralBinding } from "./SpiralBinding";
import { cn } from "@/lib/utils";

interface NewFileModalProps {
  onClose: () => void;
  projects: WorkspaceProject[];
  defaultProjectId?: string;
  defaultType?: CanvasType;
  onCreateFile: (
    data: CanvasCreateInput & { projectId: string },
  ) => Promise<void>;
}

export function NewFileModal({
  onClose,
  projects,
  defaultProjectId,
  defaultType = "markdown",
  onCreateFile,
}: NewFileModalProps) {
  const [name, setName] = useState("Untitled File");
  const [selectedType, setSelectedType] = useState<CanvasType>(defaultType);
  const [umlSubtype, setUmlSubtype] = useState<UmlSubtype>("class");
  const targetProjectId = defaultProjectId || projects[0]?.id || "";

  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState("");
  const umlSubtypeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (selectedType === "uml") {
      umlSubtypeRef.current?.scrollIntoView({
        block: "nearest",
        behavior: "smooth",
      });
    }
  }, [selectedType]);

  const canvasOptions: {
    type: CanvasType;
    label: string;
    description: string;
    icon: (props: { className?: string }) => React.ReactNode;
  }[] = [
    {
      type: "markdown",
      label: "Markdown Canvas",
      description: "Technical documentation, code snippets & notes",
      icon: (props) => <FileText {...props} />,
    },
    {
      type: "architecture",
      label: "Architecture Diagram",
      description: "Cloud infrastructure, services & API boundaries",
      icon: (props) => <Layers {...props} />,
    },
    {
      type: "flow",
      label: "Flowchart & Process",
      description: "State machines, user journeys & logic paths",
      icon: (props) => (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={props.className}
        >
          <circle cx="6" cy="12" r="3" />
          <circle cx="18" cy="6" r="3" />
          <circle cx="18" cy="18" r="3" />
          <path d="M9 12h3a3 3 0 0 0 3-3V6" />
          <path d="M12 12a3 3 0 0 1 3 3v3" />
        </svg>
      ),
    },
    {
      type: "dbml",
      label: "Database Schema",
      description: "Entity relationships, tables & foreign keys",
      icon: (props) => <Database {...props} />,
    },
    {
      type: "uml",
      label: "UML Diagram",
      description: "Class relationships & sequence timelines",
      icon: () => (
        <span className="font-mono text-xs font-black tracking-tight">
          &lt; &gt;
        </span>
      ),
    },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isCreating || !name.trim() || !targetProjectId) return;
    setIsCreating(true);
    setError("");
    try {
      await onCreateFile({
        name: name.trim(),
        type: selectedType,
        ...(selectedType === "uml" ? { subtype: umlSubtype } : {}),
        projectId: targetProjectId,
      });
      onClose();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not create the canvas.",
      );
      setIsCreating(false);
    }
  };

  const close = () => {
    if (!isCreating) onClose();
  };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isCreating) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isCreating, onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/55 p-4 backdrop-blur-xs animate-in fade-in-0 duration-200"
      onClick={close}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="new-canvas-modal-title"
        className="relative my-auto w-full max-w-[540px] pt-5 select-none animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pointer-events-none absolute top-0 right-6 left-6 z-20">
          <SpiralBinding seed={7} />
        </div>

        <RoughBox
          seed={11}
          fill="var(--paper-notepad)"
          rings="none"
          ruled={true}
          marginRule={false}
          underSheet={true}
          className="w-full"
          bodyClassName="p-5 sm:p-7 pt-10 sm:pt-11"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="mb-1 font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--ink-mute)]">
                CANVAS CREATION
              </div>
              <div className="flex items-center">
                <h2
                  id="new-canvas-modal-title"
                  className="font-notebook-title text-2xl leading-none font-bold tracking-tight text-[var(--ink)] sm:text-[26px]"
                >
                  Draft New Canvas
                </h2>
                <svg
                  width="18"
                  height="16"
                  viewBox="0 0 20 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  className="ml-2 inline-block shrink-0 text-[var(--ink)]"
                  aria-hidden="true"
                >
                  <line x1="4" y1="14" x2="16" y2="3" />
                </svg>
              </div>
              <p className="mt-1.5 font-mono text-xs leading-snug text-[var(--ink-mute)]">
                Select a notebook format for technical documentation or system
                architectures.
              </p>
            </div>

            <button
              type="button"
              onClick={close}
              aria-label="Close dialog"
              className="paper-btn paper-btn--white paper-btn--shadow mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center p-0"
            >
              <X className="h-5 w-5 stroke-[2.6]" />
            </button>
          </div>

          <div className="my-4 w-full border-b border-dashed border-[var(--ink)]/35" />

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="canvas-name"
                className="mb-1.5 block font-mono text-xs font-bold uppercase tracking-wider text-[var(--ink)]"
              >
                CANVAS NAME
              </label>
              <div className="paper-input-wrap flex items-center px-3 py-2">
                <div className="paper-box paper-box--sm paper-box--cream flex h-8 w-8 shrink-0 items-center justify-center">
                  <FileText className="h-4 w-4 stroke-[2.2]" />
                </div>
                <input
                  autoFocus
                  id="canvas-name"
                  type="text"
                  maxLength={120}
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Untitled File"
                  className="ml-3 flex-1 border-none bg-transparent font-mono text-xs font-bold text-[var(--ink)] outline-none placeholder:text-[var(--ink-faint)] sm:text-sm"
                />
              </div>
            </div>

            <div>
              <label className="mb-2 block font-mono text-xs font-bold uppercase tracking-wider text-[var(--ink)]">
                CANVAS FORMAT
              </label>

              <div
                role="radiogroup"
                aria-label="Canvas format"
                className="space-y-1.5"
                onKeyDown={(e) => {
                  if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                    if (selectedType === "uml") {
                      e.preventDefault();
                      setUmlSubtype((prev) =>
                        prev === "class" ? "sequence" : "class",
                      );
                    }
                    return;
                  }
                  if (e.key !== "ArrowDown" && e.key !== "ArrowUp") {
                    return;
                  }
                  e.preventDefault();
                  const curIdx = Math.max(
                    0,
                    canvasOptions.findIndex((o) => o.type === selectedType),
                  );
                  const step = e.key === "ArrowDown" ? 1 : -1;
                  const nextIdx =
                    (curIdx + step + canvasOptions.length) %
                    canvasOptions.length;
                  const nextOpt = canvasOptions[nextIdx];
                  if (nextOpt) {
                    setSelectedType(nextOpt.type);
                    const radios =
                      e.currentTarget.querySelectorAll<HTMLButtonElement>(
                        '[role="radio"]',
                      );
                    radios[nextIdx]?.focus();
                  }
                }}
              >
                {canvasOptions.map((option) => {
                  const isSelected = selectedType === option.type;
                  const IconComponent = option.icon;

                  return (
                    <div key={option.type} className="relative">
                      {isSelected && (
                        <>
                          <div
                            className="pointer-events-none absolute top-1/2 -left-4 z-10 hidden -translate-y-1/2 sm:block"
                            aria-hidden="true"
                          >
                            <svg
                              width="14"
                              height="22"
                              viewBox="0 0 14 22"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                              className="text-[var(--ink)]"
                            >
                              <line x1="12" y1="4" x2="2" y2="2" />
                              <line x1="12" y1="11" x2="2" y2="11" />
                              <line x1="12" y1="18" x2="2" y2="20" />
                            </svg>
                          </div>

                          <div
                            className="pointer-events-none absolute top-1/2 -right-4 z-10 hidden -translate-y-1/2 sm:block"
                            aria-hidden="true"
                          >
                            <svg
                              width="14"
                              height="22"
                              viewBox="0 0 14 22"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                              className="text-[var(--ink)]"
                            >
                              <line x1="2" y1="4" x2="12" y2="2" />
                              <line x1="2" y1="11" x2="12" y2="11" />
                              <line x1="2" y1="18" x2="12" y2="20" />
                            </svg>
                          </div>
                        </>
                      )}

                      <button
                        type="button"
                        role="radio"
                        aria-checked={isSelected}
                        tabIndex={isSelected ? 0 : -1}
                        disabled={isCreating}
                        onClick={() => setSelectedType(option.type)}
                        className={cn(
                          "paper-box flex w-full cursor-pointer items-center justify-between px-3.5 py-2 transition-transform disabled:cursor-not-allowed disabled:opacity-55",
                          isSelected
                            ? "paper-box--lime paper-box--shadow"
                            : "paper-box--white hover:paper-box--cream",
                        )}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="paper-box paper-box--sm paper-box--white flex h-9 w-9 shrink-0 items-center justify-center text-[var(--ink)]">
                            <IconComponent className="h-4 w-4 stroke-[2.2]" />
                          </div>

                          <div className="min-w-0 text-left">
                            <div className="font-notebook-title text-sm leading-tight font-bold tracking-tight">
                              {option.label}
                            </div>
                            <div
                              className={cn(
                                "mt-0.5 truncate font-mono text-[11px] leading-tight",
                                isSelected
                                  ? "text-[#2c2a24]"
                                  : "text-[var(--ink-mute)]",
                              )}
                            >
                              {option.description}
                            </div>
                          </div>
                        </div>

                        <div
                          className={cn(
                            "ml-3 h-5 w-5 shrink-0 rounded-full border-2 transition-colors",
                            isSelected
                              ? "border-[#111111] bg-[#111111] shadow-[inset_0_0_0_3px_#e9ffa3]"
                              : "border-[var(--ink)] bg-[var(--paper-sheet)]",
                          )}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {selectedType === "uml" && (
              <div ref={umlSubtypeRef}>
                <label className="mb-1.5 block font-mono text-xs font-bold uppercase tracking-wider text-[var(--ink)]">
                  UML Diagram Type
                </label>
                <div
                  role="radiogroup"
                  aria-label="UML diagram type"
                  className="grid grid-cols-2 gap-2.5"
                  onKeyDown={(e) => {
                    if (
                      e.key !== "ArrowLeft" &&
                      e.key !== "ArrowRight" &&
                      e.key !== "ArrowUp" &&
                      e.key !== "ArrowDown"
                    ) {
                      return;
                    }
                    e.preventDefault();
                    const nextSubtype: UmlSubtype =
                      umlSubtype === "class" ? "sequence" : "class";
                    setUmlSubtype(nextSubtype);
                    const targetIndex = nextSubtype === "class" ? 0 : 1;
                    const radios =
                      e.currentTarget.querySelectorAll<HTMLButtonElement>(
                        '[role="radio"]',
                      );
                    radios[targetIndex]?.focus();
                  }}
                >
                  {(
                    [
                      {
                        value: "class",
                        label: "Class Diagram",
                        description: "Classes, fields & relations",
                      },
                      {
                        value: "sequence",
                        label: "Sequence Diagram",
                        description: "Lifelines & message flows",
                      },
                    ] as const
                  ).map((sub) => {
                    const isSubSelected = umlSubtype === sub.value;
                    return (
                      <button
                        key={sub.value}
                        type="button"
                        role="radio"
                        aria-checked={isSubSelected}
                        tabIndex={isSubSelected ? 0 : -1}
                        disabled={isCreating}
                        onClick={() => setUmlSubtype(sub.value)}
                        className={cn(
                          "paper-box flex cursor-pointer items-center justify-between px-3 py-2 text-left transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)] disabled:cursor-not-allowed disabled:opacity-55",
                          isSubSelected
                            ? "paper-box--lime paper-box--shadow"
                            : "paper-box--white hover:paper-box--cream",
                        )}
                      >
                        <div className="min-w-0">
                          <div className="font-notebook-title text-sm leading-tight font-bold">
                            {sub.label}
                          </div>
                          <div
                            className={cn(
                              "mt-0.5 truncate font-mono text-[10px] leading-tight",
                              isSubSelected
                                ? "text-[#2c2a24]"
                                : "text-[var(--ink-mute)]",
                            )}
                          >
                            {sub.description}
                          </div>
                        </div>
                        <div
                          className={cn(
                            "ml-2 h-4 w-4 shrink-0 rounded-full border-2 transition-colors",
                            isSubSelected
                              ? "border-[#111111] bg-[#111111] shadow-[inset_0_0_0_2.5px_#e9ffa3]"
                              : "border-[var(--ink)] bg-[var(--paper-sheet)]",
                          )}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {error && (
              <p
                role="alert"
                className="paper-box paper-box--sm paper-box--danger px-3 py-2 font-mono text-xs font-bold"
              >
                {error}
              </p>
            )}

            <div className="flex items-center justify-end gap-3.5 border-t border-dashed border-[var(--ink)]/30 pt-4">
              <button
                type="button"
                onClick={close}
                className="paper-btn paper-btn--white paper-btn--shadow paper-btn--fold h-10 px-5 text-xs uppercase tracking-wider"
              >
                <span>CANCEL</span>
              </button>

              <button
                type="submit"
                disabled={isCreating || !name.trim() || !targetProjectId}
                className="paper-btn paper-btn--lime paper-btn--shadow paper-btn--fold h-10 px-5 text-xs uppercase tracking-wider"
              >
                <span>{isCreating ? "Creating…" : "Create Canvas"}</span>
              </button>
            </div>
          </form>
        </RoughBox>
      </div>
    </div>
  );
}
