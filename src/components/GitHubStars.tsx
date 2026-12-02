import { StarIcon } from "./StarIcon";
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

export type GitHubStarsProps = {
  /** GitHub repository in `owner/repo` or `repoName` format. Default: "CharanMunur/stargazer" */
  repo?: string;
  /** Optional initial star count */
  stargazersCount?: number;
};

export function GitHubStars({
  repo = "CharanMunur/stargazer",
  stargazersCount: initialCount,
}: GitHubStarsProps) {
  // Default to initialCount or fallback 0 if rate-limited or offline
  const [stars, setStars] = useState<number>(initialCount ?? 0);

  useEffect(() => {
    if (initialCount !== undefined) {
      setStars(initialCount);
      return;
    }

    let isMounted = true;
    const parts = repo.split("/");
    const username = parts.length > 1 ? parts[0] : "CharanMunur";
    const repoName = parts.length > 1 ? parts[1] : parts[0];

    const headers: Record<string, string> = {
      Accept: "application/vnd.github.v3+json",
    };

    fetch(`https://api.github.com/repos/${username}/${repoName}`, { headers })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!isMounted || !data) return;
        if (typeof data.stargazers_count === "number") {
          setStars(data.stargazers_count);
        }
      })
      .catch(() => {
        // Fallback quietly without logging unhandled network errors
      });

    return () => {
      isMounted = false;
    };
  }, [repo, initialCount]);

  const formattedStars = new Intl.NumberFormat("en-US", {
    notation: "compact",
    compactDisplay: "short",
  })
    .format(stars)
    .toLowerCase();

  return (
    <motion.a
      href={`https://github.com/${repo}`}
      target="_blank"
      rel="noopener noreferrer"
      initial={{ opacity: 0, y: -8, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.4, delay: 0.08, ease: "easeOut" }}
      whileTap={{ scale: 0.97 }}
      className="group h-10 inline-flex items-center gap-2 rounded-full border border-border/50 bg-muted/30 hover:bg-muted/50 px-4 text-sm font-medium tracking-tight text-foreground transition-colors hover:border-border/60 cursor-pointer backdrop-blur-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring shrink-0"
    >
      <span className="shrink-0 flex items-center justify-center w-5 h-5">
        <img
          src="/social/github.svg"
          alt="GitHub"
          className="w-5 h-5 object-contain dark:hidden shrink-0"
        />
        <img
          src="/social/github-dark.svg"
          alt="GitHub"
          className="hidden w-5 h-5 object-contain dark:block shrink-0"
        />
      </span>

      <div className="h-5 w-px shrink-0 bg-border/80" aria-hidden="true" />

      <div className="flex items-center gap-1.5">
        <AnimatePresence mode="wait">
          <motion.span
            key={formattedStars}
            initial={{ opacity: 0.6, y: -2 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0.6, y: 2 }}
            transition={{ duration: 0.2 }}
            className="text-sm text-foreground/90 font-semibold leading-none inline-flex items-center"
          >
            {formattedStars}
          </motion.span>
        </AnimatePresence>

        <StarIcon size={16} className="shrink-0 relative -top-[0.5px] transition-transform duration-200 group-hover:scale-115 group-hover:rotate-12" />
      </div>
    </motion.a>
  );
}

export default GitHubStars;
