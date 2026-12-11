import type { CSSProperties } from 'react';
import type { TopicColor } from '../domain/types';

/** Sets `--topic` for a subtree so its dots, rails and rings use the topic's color. */
export const topicStyle = (color: TopicColor): CSSProperties =>
  ({ '--topic': `var(--topic-${color})` }) as CSSProperties;
