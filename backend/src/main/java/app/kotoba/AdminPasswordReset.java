package app.kotoba;

import java.io.Console;
import java.nio.CharBuffer;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.Locale;
import java.util.UUID;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;

/** Administrator-only console tool. This class is not a web controller or Spring bean. */
public class AdminPasswordReset {
    static void validate(char[] password) {
        if(password==null||password.length<8||StandardCharsets.UTF_8.encode(CharBuffer.wrap(password)).remaining()>72)
            throw new IllegalArgumentException("Use at least 8 characters, at most 72 UTF-8 bytes.");
    }
    // The caller supplies a dedicated connection; every change commits together or rolls back.
    static void resetPassword(Connection db,String email,char[] password) throws SQLException {
        validate(password);
        String normalized=email.strip().toLowerCase(Locale.ROOT);
        if(normalized.isEmpty())throw new IllegalArgumentException("Account email is required.");
        String encoded=new BCryptPasswordEncoder(12).encode(CharBuffer.wrap(password));
        db.setAutoCommit(false);
        try {
            UUID owner;
            try(var select=db.prepareStatement("select id from kotoba.kotoba_accounts where email=? for update")) {
                select.setString(1,normalized);
                try(var result=select.executeQuery()) {
                    if(!result.next())throw new IllegalArgumentException("Account not found. Check the email; do not create a new account to replace it.");
                    owner=result.getObject("id",UUID.class);
                }
            }
            try(var update=db.prepareStatement("update kotoba.kotoba_accounts set password_hash=? where id=?")) {
                update.setString(1,encoded);update.setObject(2,owner);
                if(update.executeUpdate()!=1)throw new SQLException("Expected exactly one account to be updated.");
            }
            try(var revoke=db.prepareStatement("delete from kotoba.kotoba_sessions where owner=?")) {
                revoke.setObject(1,owner);revoke.executeUpdate();
            }
            try(var unlock=db.prepareStatement("delete from kotoba.kotoba_auth_limits where key_hash=?")) {
                byte[] digest;
                try{digest=MessageDigest.getInstance("SHA-256").digest(("email:"+normalized).getBytes(StandardCharsets.UTF_8));}
                catch(java.security.NoSuchAlgorithmException impossible){throw new IllegalStateException(impossible);}
                unlock.setString(1,HexFormat.of().formatHex(digest));unlock.executeUpdate();
            }
            db.commit();
        } catch(SQLException|RuntimeException error) {
            try{db.rollback();}catch(SQLException rollbackError){error.addSuppressed(rollbackError);}
            throw error;
        }
    }
    public static void main(String[] args) {
        if(args.length==1&&args[0].equals("--help")) {
            System.out.println("Administrator password reset. Reads backend/.env.local; asks for account email, new password twice, and database password if needed. Updates one existing account and revokes its sessions; vocabulary is unchanged.");
            return;
        }
        Console console=System.console();
        if(console==null)throw new IllegalStateException("Run in an interactive terminal without piping input or output.");
        char[] password=null,confirmation=null,dbEntered=null;
        boolean failed=false;
        try {
            var config=new HashMap<>(System.getenv());
            Path path=Path.of("backend/.env.local");
            if(!Files.exists(path))path=Path.of(".env.local");
            if(Files.exists(path))for(String line:Files.readAllLines(path,StandardCharsets.UTF_8)) {
                if(line.strip().startsWith("#")||!line.contains("="))continue;
                String[] pair=line.split("=",2);
                if(!pair[1].isBlank())config.put(pair[0].strip(),pair[1]);
            }
            String email=console.readLine("Account email: ");
            if(email==null)throw new IllegalArgumentException("Cancelled.");
            password=console.readPassword("New password (hidden): ");validate(password);
            confirmation=console.readPassword("Confirm new password (hidden): ");
            if(!Arrays.equals(password,confirmation))throw new IllegalArgumentException("Passwords do not match. Nothing changed.");
            String url=config.get("KOTOBA_DB_URL");
            if(url==null||!url.matches(".*[?&]sslmode=(require|verify-ca|verify-full)(&.*)?$"))
                throw new IllegalArgumentException("Set the JDBC URL with SSL in backend/.env.local first.");
            String dbPassword=config.get("KOTOBA_DB_PASSWORD");
            if(dbPassword==null||dbPassword.isBlank()) {
                dbEntered=console.readPassword("Database password (hidden): ");
                if(dbEntered==null)throw new IllegalArgumentException("Cancelled.");
                dbPassword=new String(dbEntered);
            }
            try(Connection db=DriverManager.getConnection(url,config.get("KOTOBA_DB_USER"),dbPassword)) {
                resetPassword(db,email,password);
            }
            console.printf("Password updated. Sign in with your email and new password. Old sessions were revoked; vocabulary is unchanged.%n");
        } catch(Exception error) {
            // Do not print credentials, SQL parameters or connection URLs.
            console.printf("Reset failed: %s%n",error instanceof IllegalArgumentException?error.getMessage():"Could not complete the database transaction. Check connection details and database access; no partial reset was committed.");
            failed=true;
        } finally {
            if(password!=null)Arrays.fill(password,'\0');
            if(confirmation!=null)Arrays.fill(confirmation,'\0');
            if(dbEntered!=null)Arrays.fill(dbEntered,'\0');
        }
        if(failed)System.exit(1);
    }
}
