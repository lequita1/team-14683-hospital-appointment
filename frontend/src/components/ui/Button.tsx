import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost' | 'teal';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  loadingText?: string;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[#0e7fa3] text-white hover:bg-[#0b6480] border border-transparent shadow-xs',
  secondary:
    'bg-[#ddf6fc] text-[#17324d] hover:bg-[#c5eef9] border border-[#aee6f6]',
  teal:
    'bg-[#238e7e] text-white hover:bg-[#1c7568] border border-transparent shadow-xs',
  outline:
    'bg-white text-[#17324d] hover:bg-[#f2fafd] border border-[#d0e2ec] shadow-xs',
  danger:
    'bg-red-700 text-white hover:bg-red-800 border border-transparent shadow-xs',
  ghost:
    'bg-transparent text-[#526476] hover:bg-[#ddf6fc]/60 hover:text-[#17324d] border border-transparent',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'px-3 py-1.5 text-xs rounded-xl',
  md: 'px-4 py-2 text-sm rounded-xl',
  lg: 'px-5 py-2.5 text-base rounded-2xl',
};

export function Button({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  loadingText,
  disabled,
  className = '',
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  const isDisabled = Boolean(disabled || isLoading);

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={isLoading || undefined}
      className={`inline-flex items-center justify-center gap-2 font-semibold transition-all duration-150 active:scale-[0.99] focus-visible:outline-3 focus-visible:outline-[#0e7fa3] focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 disabled:active:scale-100 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`.trim()}
      {...rest}
    >
      {isLoading && (
        <span
          aria-hidden="true"
          className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      )}
      <span>{isLoading && loadingText ? loadingText : children}</span>
    </button>
  );
}
