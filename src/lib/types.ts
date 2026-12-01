export const STATUSES = ["new", "contacted", "bought", "passed"] as const;
export type Status = (typeof STATUSES)[number];

export const STATUS_LABELS: Record<Status, string> = {
  new: "New",
  contacted: "Contacted",
  bought: "Bought",
  passed: "Passed",
};

export const CONDITIONS = ["Excellent", "Good", "Fair", "Needs work"] as const;
export type Condition = (typeof CONDITIONS)[number];

/** What the seller sends us (photos are storage paths, uploaded beforehand). */
export type SubmissionInput = {
  year: number;
  make: string;
  model: string;
  mileage: number;
  condition: Condition | null;
  askingPrice: number;
  comments: string;
  name: string;
  phone: string;
  email: string;
  zip: string;
  photos: string[];
};

export type Submission = SubmissionInput & {
  id: string;
  createdAt: string;
  status: Status;
  statusChangedAt: string;
  /** Set when the daily cleanup deleted this offer's photos. */
  photosRemovedAt: string | null;
};

/** Where the browser should PUT one photo's bytes. */
export type UploadTarget = {
  path: string;
  url: string;
};
