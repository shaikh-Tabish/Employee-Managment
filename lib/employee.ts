export type EmployeeStatus = "registered" | "active";

export interface Employee {
  id: string;
  employeeId: string;
  name: string;
  age: number | null;
  email: string;
  phone: string | null;
  department: string | null;
  jobTitle: string | null;
  managerEmployeeId: string | null;
  status: EmployeeStatus;
  createdAt: string;
  updatedAt: string;
}

export interface EmployeeFormInput {
  employeeId: string;
  name: string;
  age: string;
  email: string;
  phone: string;
}

export type EmployeeFieldName = keyof EmployeeFormInput;

export type EmployeeFieldErrors = Partial<Record<EmployeeFieldName, string>>;

export interface NormalizedEmployeePayload {
  employeeId: string;
  name: string;
  age: number | null;
  email: string;
  phone: string | null;
}

export interface SignupFormInput {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export interface NormalizedSignupPayload {
  name: string;
  email: string;
}

export interface EmployeeDetailsInput {
  phone: string;
  age: string;
  department: string;
}

export type EmployeeDetailsFieldName = keyof EmployeeDetailsInput;

export type EmployeeDetailsFieldErrors = Partial<
  Record<EmployeeDetailsFieldName, string>
>;

export interface NormalizedEmployeeDetails {
  phone: string;
  age: number;
  department: string;
}

export interface EmailOtpInput {
  email: string;
  code: string;
}

/**
 * Returns true when the employee has filled all required post-login details.
 */
export function isEmployeeProfileComplete(
  employee: Pick<Employee, "phone" | "age" | "department">
): boolean {
  return (
    employee.phone !== null &&
    employee.phone !== "" &&
    employee.age !== null &&
    employee.department !== null &&
    employee.department !== ""
  );
}

export const EMPTY_EMPLOYEE_DETAILS: EmployeeDetailsInput = {
  phone: "",
  age: "",
  department: "",
};

export const EMPTY_EMAIL_OTP: EmailOtpInput = {
  email: "",
  code: "",
};

const OTP_PATTERN = /^\d{6}$/;

/**
 * Validates the email verification code submitted by the employee.
 */
export function validateEmailOtp(input: EmailOtpInput): {
  errors: Partial<Record<keyof EmailOtpInput, string>>;
  data: { email: string; code: string } | null;
} {
  const errors: Partial<Record<keyof EmailOtpInput, string>> = {};
  const email = input.email.trim().toLowerCase();
  const code = input.code.trim();

  if (!email) {
    errors.email = "Email is required.";
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = "Enter a valid email address.";
  }

  if (!code) {
    errors.code = "Enter the 6-digit code from your email.";
  } else if (!OTP_PATTERN.test(code)) {
    errors.code = "The code must be exactly 6 digits.";
  }

  if (Object.keys(errors).length > 0) {
    return { errors, data: null };
  }
  return { errors: {}, data: { email, code } };
}

export function parseEmailOtpInput(body: unknown): EmailOtpInput {
  const record = (body && typeof body === "object" ? body : {}) as Record<
    string,
    unknown
  >;
  return {
    email: String(record.email ?? ""),
    code: String(record.code ?? record.otp ?? ""),
  };
}

export type SignupFieldName = keyof SignupFormInput;

export type SignupFieldErrors = Partial<Record<SignupFieldName, string>>;

export type EmployeeSortField =
  | "createdAt"
  | "updatedAt"
  | "employeeId"
  | "name"
  | "age";

export type SortOrder = "asc" | "desc";

export interface EmployeeQueryOptions {
  q?: string;
  minAge?: number;
  maxAge?: number;
  sortBy?: EmployeeSortField;
  order?: SortOrder;
  page?: number;
  limit?: number;
}

export interface EmployeeStats {
  totalEmployees: number;
  averageAge: number | null;
  minAge: number | null;
  maxAge: number | null;
}

export interface EmployeeListResult {
  employees: Employee[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  stats: EmployeeStats;
}

export const EMPTY_EMPLOYEE_FORM: EmployeeFormInput = {
  employeeId: "",
  name: "",
  age: "",
  email: "",
  phone: "",
};

export const EMPTY_SIGNUP_FORM: SignupFormInput = {
  name: "",
  email: "",
  password: "",
  confirmPassword: "",
};

const EMPLOYEE_ID_PATTERN = /^[A-Za-z0-9_-]{2,20}$/;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_CHARS_PATTERN = /^[+\d\s().-]+$/;

/**
 * Safely coerces an unknown request body into an EmployeeFormInput object.
 */
export function parseEmployeeFormInput(body: unknown): EmployeeFormInput {
  const record = (body && typeof body === "object" ? body : {}) as Record<
    string,
    unknown
  >;
  return {
    employeeId: String(record.employeeId ?? ""),
    name: String(record.name ?? ""),
    age: String(record.age ?? ""),
    email: String(record.email ?? ""),
    phone: String(record.phone ?? ""),
  };
}

/**
 * Extracts only the employee fields explicitly present in a partial PATCH body.
 */
export function extractPartialEmployeeInput(
  body: unknown
): Partial<EmployeeFormInput> {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return {};
  }
  const record = body as Record<string, unknown>;
  const partial: Partial<EmployeeFormInput> = {};
  const keys: EmployeeFieldName[] = [
    "employeeId",
    "name",
    "age",
    "email",
    "phone",
  ];

  for (const key of keys) {
    if (key in record && record[key] !== undefined) {
      partial[key] = String(record[key] ?? "");
    }
  }
  return partial;
}

/**
 * Validates and normalizes employee form input for both client and server checks.
 */
export function validateEmployeeInput(input: EmployeeFormInput): {
  errors: EmployeeFieldErrors;
  data: NormalizedEmployeePayload | null;
} {
  const errors: EmployeeFieldErrors = {};

  const employeeId = input.employeeId.trim().toUpperCase();
  const name = input.name.trim().replace(/\s+/g, " ");
  const ageText = input.age.trim();
  const email = input.email.trim().toLowerCase();
  const phone = input.phone.trim().replace(/\s+/g, " ");

  if (!employeeId) {
    errors.employeeId = "Employee ID is required.";
  } else if (!EMPLOYEE_ID_PATTERN.test(employeeId)) {
    errors.employeeId =
      "Use 2–20 letters, numbers, hyphens, or underscores (e.g. EMP-101).";
  }

  if (!name) {
    errors.name = "Name is required.";
  } else if (name.length < 2 || name.length > 80) {
    errors.name = "Name must be between 2 and 80 characters.";
  }

  const parsedAge = Number(ageText);
  if (ageText && (!Number.isInteger(parsedAge) || parsedAge < 18 || parsedAge > 100)) {
    errors.age = "Age must be a whole number between 18 and 100.";
  }

  if (!email) {
    errors.email = "Email is required.";
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = "Enter a valid email address (e.g. alex@company.com).";
  }

  const digitCount = phone.replace(/\D/g, "").length;
  if (
    phone &&
    (!PHONE_CHARS_PATTERN.test(phone) || digitCount < 7 || digitCount > 15)
  ) {
    errors.phone = "Enter a valid phone number containing 7–15 digits.";
  }

  if (Object.keys(errors).length > 0) {
    return { errors, data: null };
  }

  return {
    errors: {},
    data: {
      employeeId,
      name,
      age: ageText ? parsedAge : null,
      email,
      phone: phone || null,
    },
  };
}

/**
 * Safely coerces an unknown signup request body into a SignupFormInput object.
 */
export function parseSignupFormInput(body: unknown): SignupFormInput {
  const record = (body && typeof body === "object" ? body : {}) as Record<
    string,
    unknown
  >;
  return {
    name: String(record.name ?? ""),
    email: String(record.email ?? ""),
    password: String(record.password ?? ""),
    confirmPassword: String(record.confirmPassword ?? ""),
  };
}

const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 72;

/**
 * Returns an error message for an invalid password, or null when it is valid.
 */
export function validatePassword(password: string): string | null {
  if (!password) {
    return "Password is required.";
  }
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`;
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    return `Password must be at most ${PASSWORD_MAX_LENGTH} characters.`;
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return "Password must contain at least one letter and one number.";
  }
  return null;
}

/**
 * Validates sign-up input (name, email, password, confirmation).
 */
export function validateSignupInput(input: SignupFormInput): {
  errors: SignupFieldErrors;
  data: NormalizedSignupPayload | null;
  password: string | null;
} {
  const errors: SignupFieldErrors = {};

  const name = input.name.trim().replace(/\s+/g, " ");
  const email = input.email.trim().toLowerCase();

  if (!name) {
    errors.name = "Name is required.";
  } else if (name.length < 2 || name.length > 80) {
    errors.name = "Name must be between 2 and 80 characters.";
  }

  if (!email) {
    errors.email = "Email is required.";
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = "Enter a valid email address (e.g. alex@company.com).";
  }

  const passwordError = validatePassword(input.password);
  if (passwordError) {
    errors.password = passwordError;
  }

  if (!input.confirmPassword) {
    errors.confirmPassword = "Please confirm your password.";
  } else if (input.confirmPassword !== input.password) {
    errors.confirmPassword = "Passwords do not match.";
  }

  if (Object.keys(errors).length > 0) {
    return { errors, data: null, password: null };
  }

  return {
    errors: {},
    data: { name, email },
    password: input.password,
  };
}

/**
 * Validates the post-sign-in employee details form.
 */
export function validateEmployeeDetails(input: EmployeeDetailsInput): {
  errors: EmployeeDetailsFieldErrors;
  data: NormalizedEmployeeDetails | null;
} {
  const errors: EmployeeDetailsFieldErrors = {};
  const phone = input.phone.trim().replace(/\s+/g, " ");
  const ageText = input.age.trim();
  const department = input.department.trim().replace(/\s+/g, " ");

  const digitCount = phone.replace(/\D/g, "").length;
  if (!phone) {
    errors.phone = "Mobile No is required.";
  } else if (
    !PHONE_CHARS_PATTERN.test(phone) ||
    digitCount < 7 ||
    digitCount > 15
  ) {
    errors.phone = "Enter a valid mobile number containing 7–15 digits.";
  }

  const parsedAge = Number(ageText);
  if (!ageText) {
    errors.age = "Age is required.";
  } else if (!Number.isInteger(parsedAge) || parsedAge < 18 || parsedAge > 100) {
    errors.age = "Age must be a whole number between 18 and 100.";
  }

  if (!department) {
    errors.department = "Department is required.";
  } else if (department.length < 2 || department.length > 60) {
    errors.department = "Department must be between 2 and 60 characters.";
  }

  if (Object.keys(errors).length > 0) {
    return { errors, data: null };
  }

  return {
    errors: {},
    data: { phone, age: parsedAge, department },
  };
}

/**
 * Safely coerces an unknown request body into an EmployeeDetailsInput object.
 */
export function parseEmployeeDetailsInput(body: unknown): EmployeeDetailsInput {
  const record = (body && typeof body === "object" ? body : {}) as Record<
    string,
    unknown
  >;
  return {
    phone: String(record.phone ?? ""),
    age: String(record.age ?? ""),
    department: String(record.department ?? ""),
  };
}

/**
 * Formats employee records as an RFC 4180 CSV string.
 */
export function employeesToCsv(employees: Employee[]): string {
  const headers = [
    "Employee ID",
    "Name",
    "Age",
    "Email",
    "Phone No",
    "Status",
    "Created At",
  ];
  const escapeCell = (value: string | number | null | undefined) => {
    const str = String(value ?? "");
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = employees.map((emp) =>
    [
      emp.employeeId,
      emp.name,
      emp.age,
      emp.email,
      emp.phone,
      emp.status,
      emp.createdAt,
    ]
      .map(escapeCell)
      .join(",")
  );

  return [headers.join(","), ...rows].join("\r\n");
}
