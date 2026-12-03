import java.io.Console;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.sql.Connection;
import java.sql.DriverManager;
import java.util.Base64;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.Locale;

/** Local administrator tool. Never expose this action as an unauthenticated HTTP endpoint. */
class IssueRecovery {
    static String hash(String value) throws Exception {
        return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));
    }
    public static void main(String[] args) throws Exception {
        if (args.length>0 && args[0].equals("--help")) {
            System.out.println("Issue a single-use recovery code after verifying the account owner. Reads backend/.env.local and asks for email and DB password locally. Run only on the administrator's machine.");
            return;
        }
        Console console=System.console();
        if(console==null)throw new IllegalStateException("Run this tool in an interactive terminal, without piping input or output.");
        var config=new HashMap<>(System.getenv());
        Path path=Path.of("backend/.env.local");
        if(!Files.exists(path))path=Path.of(".env.local");
        if(Files.exists(path))for(String line:Files.readAllLines(path,StandardCharsets.UTF_8)) {
            if(line.strip().startsWith("#")||!line.contains("="))continue;
            String[] pair=line.split("=",2);
            if(!pair[1].isBlank())config.put(pair[0].strip(),pair[1]);
        }
        String email=console.readLine("Account email (verify the owner first): ").strip().toLowerCase(Locale.ROOT);
        String password=config.get("KOTOBA_DB_PASSWORD");
        if(password==null||password.isBlank()){
            char[] entered=console.readPassword("Database password (hidden): ");
            if(entered==null)throw new IllegalStateException("Password entry cancelled.");
            password=new String(entered);java.util.Arrays.fill(entered,'\0');
        }
        String url=config.get("KOTOBA_DB_URL");
        if(url==null||!url.matches(".*[?&]sslmode=(require|verify-ca|verify-full)(&.*)?$"))throw new IllegalStateException("Configure a database JDBC URL with SSL in backend/.env.local.");
        byte[] random=new byte[32];new SecureRandom().nextBytes(random);
        String code=Base64.getUrlEncoder().withoutPadding().encodeToString(random);
        try(Connection db=DriverManager.getConnection(url,config.get("KOTOBA_DB_USER"),password)){
            db.setAutoCommit(false);
            try {
                try(var update=db.prepareStatement("update kotoba.kotoba_accounts set recovery_hash=? where email=?")){
                    update.setString(1,hash(code));update.setString(2,email);
                    if(update.executeUpdate()!=1)throw new IllegalStateException("Account not found. Deploy backend migration V3 first, and verify the email.");
                }
                try(var revoke=db.prepareStatement("delete from kotoba.kotoba_sessions where owner=(select id from kotoba.kotoba_accounts where email=?)")){
                    revoke.setString(1,email);revoke.executeUpdate();
                }
                try(var limit=db.prepareStatement("delete from kotoba.kotoba_auth_limits where key_hash=?")){
                    limit.setString(1,hash("email:"+email));limit.executeUpdate();
                }
                db.commit();
                console.printf("Recovery code (shown once): %s%nOld recovery codes and sessions are now invalid. Give this code privately to the verified account owner.%n",code);
            }catch(Exception error){db.rollback();throw error;}
        }
    }
}
