///usr/bin/env java --source 25 "$0" "$@"; exit $?
//
// Exports the business data from the local H2 database as PostgreSQL INSERT
// statements, for loading into a deployed database that already has the schema.
//
//   java -cp /path/to/h2.jar scripts/ExportH2Data.java \
//        "jdbc:h2:file:./backend/data/backenddb" out.sql
//
// Notes on the choices here:
//  - Primary keys are preserved, because the foreign keys between purchases,
//    payments, refunds and their supplier/yarn type refer to them.
//  - Every statement is ON CONFLICT (id) DO NOTHING, so re-running the load is
//    safe and will not duplicate rows.
//  - Identity sequences are advanced past the copied ids at the end. Without
//    that, the first row the app inserts afterwards reuses id 1 and fails.
//  - app_user is deliberately skipped: logins belong to their environment and
//    come from configuration there.

import java.io.PrintWriter;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.ResultSetMetaData;
import java.sql.Statement;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public class ExportH2Data {

    /**
     * Table -> the columns the current entities define, parents before children so
     * the load satisfies foreign keys as it goes.
     *
     * <p>Listed explicitly rather than read from the source database's metadata:
     * local H2 runs with ddl-auto=update, which adds columns but never drops them,
     * so a long-lived development database accumulates columns that no longer
     * exist in the schema being loaded into. Selecting those would fail the load.
     */
    private static final Map<String, List<String>> TABLES = new LinkedHashMap<>() {{
        put("supplier", List.of("id", "name", "phone", "address", "notes"));
        put("yarn_type", List.of("id", "name", "default_unit", "notes"));
        put("yarn_purchase", List.of("id", "supplier_id", "yarn_type_id", "color_or_lot",
                "quantity", "unit_price", "transport_fee", "purchase_date", "notes"));
        put("payment", List.of("id", "supplier_id", "amount", "payment_date", "method", "notes"));
        put("refund", List.of("id", "supplier_id", "amount", "refund_date", "reason", "notes"));
    }};

    public static void main(String[] args) throws Exception {
        if (args.length < 2) {
            System.err.println("usage: ExportH2Data <h2-jdbc-url> <output.sql>");
            System.exit(2);
        }
        String url = args[0];
        Path out = Path.of(args[1]);

        try (Connection connection = DriverManager.getConnection(url, "sa", "");
             PrintWriter writer = new PrintWriter(Files.newBufferedWriter(out, StandardCharsets.UTF_8))) {

            writer.println("-- Data exported from the local H2 database.");
            writer.println("-- Load into a database that already has the schema (Flyway V1 applied).");
            writer.println("BEGIN;");
            writer.println();

            int grandTotal = 0;
            for (Map.Entry<String, List<String>> entry : TABLES.entrySet()) {
                warnAboutExtraColumns(connection, entry.getKey(), entry.getValue());
                int rows = exportTable(connection, entry.getKey(), entry.getValue(), writer);
                grandTotal += rows;
                System.out.printf("  %-14s %d row(s)%n", entry.getKey(), rows);
            }

            writer.println("-- Move each identity sequence past the ids just inserted.");
            for (String table : TABLES.keySet()) {
                writer.printf("""
                        DO $$ DECLARE next_id bigint; BEGIN
                          SELECT COALESCE(MAX(id), 0) + 1 INTO next_id FROM %1$s;
                          EXECUTE format('ALTER TABLE %1$s ALTER COLUMN id RESTART WITH %%s', next_id);
                        END $$;%n""", table);
            }

            writer.println();
            writer.println("COMMIT;");
            System.out.printf("%nWrote %d row(s) to %s%n", grandTotal, out.toAbsolutePath());
        }
    }

    private static int exportTable(Connection connection, String table, List<String> columnNames,
            PrintWriter writer) throws Exception {
        String columns = String.join(", ", columnNames);
        int rows = 0;
        try (Statement statement = connection.createStatement();
             ResultSet resultSet = statement.executeQuery(
                     "SELECT " + columns + " FROM " + table + " ORDER BY id")) {

            ResultSetMetaData meta = resultSet.getMetaData();
            int columnCount = meta.getColumnCount();

            while (resultSet.next()) {
                StringBuilder values = new StringBuilder();
                for (int i = 1; i <= columnCount; i++) {
                    values.append(i > 1 ? ", " : "").append(literal(resultSet.getObject(i)));
                }
                writer.printf("INSERT INTO %s (%s) VALUES (%s) ON CONFLICT (id) DO NOTHING;%n",
                        table, columns, values);
                rows++;
            }
        }
        writer.println();
        return rows;
    }

    /** Reports columns present locally that the target schema will not have. */
    private static void warnAboutExtraColumns(Connection connection, String table,
            List<String> expected) throws Exception {
        try (Statement statement = connection.createStatement();
             ResultSet resultSet = statement.executeQuery(
                     "SELECT LOWER(column_name) FROM information_schema.columns "
                             + "WHERE LOWER(table_name) = '" + table + "'")) {
            while (resultSet.next()) {
                String column = resultSet.getString(1);
                if (!expected.contains(column)) {
                    System.out.printf("  note: %s.%s exists locally but not in the schema being "
                            + "loaded into; skipping it%n", table, column);
                }
            }
        }
    }

    /** SQL literal for a value, quoting and escaping so Arabic text and apostrophes survive. */
    private static String literal(Object value) {
        return switch (value) {
            case null -> "NULL";
            case Number n -> n instanceof BigDecimal d ? d.toPlainString() : n.toString();
            case Boolean b -> b ? "TRUE" : "FALSE";
            // Dates, timestamps and strings all render as quoted literals; doubling
            // any embedded quote is what keeps a name like O'Brien valid SQL.
            default -> "'" + value.toString().replace("'", "''") + "'";
        };
    }
}
