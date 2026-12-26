#!/usr/bin/env node
/**
 * Generates an idempotent PostgreSQL snippet to insert N performance-test
 * students into `student_directory` if they are not already present via CSV
 * ingestion.
 *
 * Usage:
 *   node perf/k6/scripts/generate-student-directory-sql.mjs 100 <organization-uuid>
 */

const count = parseInt(process.argv[2] || "100", 10);
const orgId =
  process.argv[3] || "f02dcda7-a167-4d5b-8436-5d71c8e3b7aa";

const values = [];
for (let i = 1; i <= count; i++) {
  const num = String(23127000 + i);
  const email = `${num}@student.hcmus.edu.vn`;
  const name = `Perf Student ${String(i).padStart(3, "0")}`;
  values.push(
    `  ('${orgId}', '${num}', '${email}', '${name}', 'Information Technology', 'ACTIVE')`,
  );
}

const sql = `-- Idempotent seed of ${count} students into student_directory
INSERT INTO student_directory (organization_id, student_number, email, full_name, faculty, status)
VALUES
${values.join(",\n")}
ON CONFLICT (organization_id, student_number) DO NOTHING;
`;

process.stdout.write(sql);
