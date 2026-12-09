import { z } from "zod";

export const signupSchema = z
    .object({
        username: z
            .string()
            .trim()
            .min(3, "Username must be at least 3 characters")
            .max(20, "Username cannot exceed 20 characters")
            .regex(
                /^[a-zA-Z0-9_]+$/,
                "Only letters, numbers, and underscores are allowed"
            ),

        email: z
            .string()
            .trim()
            .email("Enter a valid email address")
            .max(254, "Email is too long")
            .transform((value) => value.toLowerCase()),

        password: z
            .string()
            .min(8, "Password must be at least 8 characters")
            .max(128, "Password cannot exceed 128 characters"),

        confirmPassword: z.string(),
    })
    .refine(
        (data) => data.password === data.confirmPassword,
        {
            message: "Passwords do not match",
            path: ["confirmPassword"],
        }
    );

export const loginSchema = z.object({
    email: z
        .string()
        .trim()
        .email("Enter a valid email address")
        .max(254, "Email is too long")
        .transform((value) => value.toLowerCase()),

    password: z
        .string()
        .min(1, "Password is required")
        .max(128, "Invalid email or password"),
});

export type SignupSchemaInput = z.input<typeof signupSchema>;
export type SignupSchemaOutput = z.output<typeof signupSchema>;

export type LoginSchemaInput = z.input<typeof loginSchema>;
export type LoginSchemaOutput = z.output<typeof loginSchema>;