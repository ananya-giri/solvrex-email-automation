export type MatchStatus = 'MATCHED' | 'MISSING' | 'AMBIGUOUS' | 'SHARED_WARNING';

export interface MatchItem {
  status: MatchStatus;
  recipientEmail: string;
  filename?: string;
  ref?: string;
  candidates?: string[];
  sharedWith?: string[];
}

export interface SheetRow {
  name: string;
  email: string;
  documentRef: string;
  [key: string]: string;
}

export interface SheetIssue {
  row: number;
  type: string;
  email: string;
}

export interface ZipRejectedItem {
  name: string;
  reason: string;
}

export interface PreviewAnalysis {
  sheet: {
    filename: string;
    headers: string[];
    rowCount: number;
  };
  rows: SheetRow[];
  mapping: Record<string, string>;
  needsMapping: boolean;
  issues: SheetIssue[];
  matches: MatchItem[];
  zipRejected?: ZipRejectedItem[];
}
