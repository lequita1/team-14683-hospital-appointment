import type { HTMLAttributes, ReactNode } from 'react';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  interactive?: boolean;
}

export function Card({
  children,
  interactive = false,
  className = '',
  ...rest
}: CardProps) {
  return (
    <div
      className={`rounded-[18px] border border-[#dce8f0] bg-white p-6 shadow-[0_8px_24px_-14px_rgba(23,50,77,0.12)] ${
        interactive ? 'card-interactive' : ''
      } ${className}`.trim()}
      {...rest}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={`mb-4 space-y-1 ${className}`.trim()}>{children}</div>;
}

export function CardTitle({
  children,
  className = '',
  id,
}: {
  children: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <h2 id={id} className={`text-lg font-semibold text-[#17324d] ${className}`.trim()}>
      {children}
    </h2>
  );
}

export function CardDescription({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) {
  return <p className={`text-sm text-[#526476] ${className}`.trim()}>{children}</p>;
}
