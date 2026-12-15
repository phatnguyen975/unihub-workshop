import { initialsOf } from "../lib/initials";

export function Avatar({
  name,
  avatarUrl,
  className = "",
}: {
  name: string;
  avatarUrl?: string | null;
  className?: string;
}) {
  return (
    <span
      className={`grid shrink-0 place-items-center overflow-hidden rounded-full [&_img]:size-full [&_img]:object-cover ${className}`}
      aria-hidden="true"
    >
      {avatarUrl ? <img src={avatarUrl} alt="" /> : initialsOf(name)}
    </span>
  );
}
