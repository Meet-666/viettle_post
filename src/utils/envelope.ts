export type SuccessEnvelope<T = unknown> = {
  status: number;
  error: false;
  message: string;
  data: T;
};

export type ErrorEnvelope = {
  status: number;
  error: true;
  message: string;
  data: null;
};

export const ok = <T>(data: T, message = "OK", status = 200): SuccessEnvelope<T> => ({
  status,
  error: false,
  message,
  data,
});

export const err = (status: number, message: string): ErrorEnvelope => ({
  status,
  error: true,
  message,
  data: null,
});
