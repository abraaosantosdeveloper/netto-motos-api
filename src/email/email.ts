import nodemailer from 'nodemailer'
import { env } from '../config.js'

export type Email = {
    para: string
    assunto: string
    texto: string
}

// Porta 465 usa TLS desde o início; 587 começa sem TLS e sobe com STARTTLS
const transportador = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORTA,
    secure: env.SMTP_PORTA === 465,
    auth: {
        user: env.APP_EMAIL,
        pass: env.APP_PASSWORD,
    },
})

export async function enviarEmail(email: Email) {
    await transportador.sendMail({
        from: env.APP_EMAIL,
        to: email.para,
        subject: email.assunto,
        text: email.texto,
    })
}

export async function verificarConexaoSmtp() {
    await transportador.verify()
}
