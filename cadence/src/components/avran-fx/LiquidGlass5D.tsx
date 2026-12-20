/**
 * <LiquidGlass5D>: any surface becomes a piece of the shared 5D glass. It tilts toward the exact
 * finger position (TorqueLayer, via data-torque), carries a light-following tint below and a sheen
 * above its content (separate Z depths), ripples where it is pressed and catches field glints.
 * No layout change: the two optical layers are absolutely positioned first children.
 */
import { createElement, forwardRef, type ElementType, type ReactNode } from 'react';

interface Props {
  as?: ElementType;
  className?: string;
  children?: ReactNode;
  [k: string]: unknown;
}

export const LiquidGlass5D = forwardRef<HTMLElement, Props>(function LiquidGlass5D({ as = 'div', className = '', children, ...rest }, ref) {
  const kids: ReactNode[] = [<span key="lg-t" className="lg5-tint" aria-hidden />, <span key="lg-s" className="lg5-sheen" aria-hidden />];
  return createElement(as as ElementType, { ref, 'data-torque': '', className: `lg5 ${className}`, ...rest }, ...kids, children as ReactNode);
});
