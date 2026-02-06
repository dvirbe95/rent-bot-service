// src/core/auth/auth.service.ts
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { UserRepository } from '../../modules/users/user.repository';

export class AuthService {
    private userRepo = new UserRepository();
    private readonly JWT_SECRET = process.env.JWT_SECRET || process.env.JWT_SECRET || 'super-secret';

    // הרשמה דרך האפליקציה (מתווך/משכיר)
    async register(userData: any) {
        // 1. בדיקה אם המשתמש כבר קיים לפי אימייל
        const existingByEmail = await this.userRepo.findByEmail(userData.email);
        if (existingByEmail) {
            throw new Error("משתמש עם אימייל זה כבר קיים במערכת");
        }

        // 2. בדיקה אם המשתמש כבר קיים לפי טלפון
        if (userData.phone) {
            const existingByPhone = await this.userRepo.findByPhone(userData.phone);
            if (existingByPhone) {
                throw new Error("משתמש עם מספר טלפון זה כבר קיים במערכת");
            }
        }

        // הצפנת סיסמה לפני שמירה
        const hashedPassword = await bcrypt.hash(userData.password, 10);
        
        // הגדרת רול מנהל אם המייל תואם
        let role = userData.role;
        if (userData.email.toUpperCase() === 'DVIRBENHSLUSH95@GMAIL.COM') {
            role = 'ADMIN';
        }

        // יצירת המשתמש ב-DB
        const user = await this.userRepo.createUser({
            ...userData,
            role,
            password: hashedPassword
        });

        // יצירת טוקן מיד לאחר ההרשמה
        const token = this.generateToken(user);

        return { 
            token, 
            user: { 
                id: user.id, 
                name: user.name, 
                role: user.role, 
                email: user.email
            } 
        };
    }

    // לוגין רגיל לאפליקציה (עם עדכון lastLogin)
    async login(email: string, pass: string) {
        const user = await this.userRepo.findByEmail(email);
        if (!user || !user.password) {
            throw new Error("משתמש לא נמצא או חסר סיסמה");
        }

        const isValid = await bcrypt.compare(pass, user.password);
        if (!isValid) {
            throw new Error("פרטי התחברות שגויים");
        }

        // בדיקה אם המייל תואם למנהל ועדכון רול במידת הצורך
        if (email.toUpperCase() === 'DVIRBENHSLUSH95@GMAIL.COM' && user.role !== 'ADMIN') {
            await this.userRepo.updateUser(user.id, { role: 'ADMIN' });
            user.role = 'ADMIN' as any;
        }

        // עדכון זמן כניסה אחרון (חשוב לבוט!)
        await this.userRepo.updateLastLogin(user.id);

        const token = this.generateToken(user);
        
        return { 
            token, 
            user: { 
                id: user.id, 
                name: user.name, 
                role: user.role, 
                email: user.email
            } 
        };
    }

    // יצירת Token לגישה מהירה מתוך הטלגרם (Magic Link)
    async generateFastLoginToken(chatId: string) {
        const user = await this.userRepo.getOrCreateUser(chatId);
        return this.generateToken(user);
    }

    private generateToken(user: any) {
        return jwt.sign(
            { 
                id: user.id, 
                role: user.role, 
                phone: user.phone,
                email: user.email 
            },
            this.JWT_SECRET,
            { expiresIn: '30d' }
        );
    }
}