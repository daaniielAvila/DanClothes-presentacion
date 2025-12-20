const nodemailer = require('nodemailer');

const sendEmail = async (to, subject, html) => {
    console.log('Attemping to send email to:', to);
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
        console.error('CRITICAL: EMAIL_USER or EMAIL_PASS is missing in process.env');
        throw new Error('Missing email credentials');
    }

    try {
        const transporter = nodemailer.createTransport({
            service: 'gmail',
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASS
            },
            tls: {
                rejectUnauthorized: false
            }
        });

        const info = await transporter.sendMail({
            from: `"DanClothes" <${process.env.EMAIL_USER}>`,
            to,
            subject,
            html
        });
        console.log('Email sent successfully:', info.messageId);
        return info;
    } catch (error) {
        console.error('Error in sendEmail utility:', error);
        throw error;
    }
};

module.exports = { sendEmail };
