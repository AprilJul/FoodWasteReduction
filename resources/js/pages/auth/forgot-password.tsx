import { Head, Link } from '@inertiajs/react';
import { CheckCircle2, KeyRound, Mail, ShieldCheck, User } from 'lucide-react';
import type { FormEvent } from 'react';
import { useState } from 'react';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { frsApi } from '@/lib/frs-api';
import { login } from '@/routes';

type Step = 'request' | 'verify-email' | 'verify-otp' | 'reset' | 'done';

export default function ForgotPassword() {
    const [step, setStep] = useState<Step>('request');
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [otp, setOtp] = useState('');
    const [token, setToken] = useState('');
    const [password, setPassword] = useState('');
    const [passwordConfirmation, setPasswordConfirmation] = useState('');
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState('');
    const [error, setError] = useState('');

    async function handleSubmitRequest(e: FormEvent) {
        e.preventDefault();
        setBusy(true);
        setError('');
        setNotice('');

        try {
            const res = await frsApi<{ message: string }>(
                '/forgot-password/request',
                {
                    method: 'POST',
                    body: JSON.stringify({ name }),
                },
            );
            setNotice(res.message);
            setStep('verify-email');
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : 'Gagal mengirim permintaan perubahan password.',
            );
        } finally {
            setBusy(false);
        }
    }

    async function handleSendOtp(e: FormEvent) {
        e.preventDefault();
        setBusy(true);
        setError('');
        setNotice('');

        try {
            const res = await frsApi<{ message: string }>(
                '/forgot-password/verify-email',
                {
                    method: 'POST',
                    body: JSON.stringify({ name, email }),
                },
            );
            setNotice(res.message);
            setStep('verify-otp');
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : 'Gagal mengirim kode OTP verifikasi.',
            );
        } finally {
            setBusy(false);
        }
    }

    async function handleVerifyOtp(e: FormEvent) {
        e.preventDefault();
        setBusy(true);
        setError('');
        setNotice('');

        try {
            const res = await frsApi<{
                verified: boolean;
                token: string;
                message: string;
            }>('/forgot-password/verify-otp', {
                method: 'POST',
                body: JSON.stringify({ name, email, otp }),
            });
            setToken(res.token);
            setNotice(res.message);
            setStep('reset');
        } catch (err) {
            setError(
                err instanceof Error ? err.message : 'Kode OTP tidak valid.',
            );
        } finally {
            setBusy(false);
        }
    }

    async function handleCompleteReset(e: FormEvent) {
        e.preventDefault();
        setBusy(true);
        setError('');
        setNotice('');

        try {
            const res = await frsApi<{ message: string }>(
                '/forgot-password/complete',
                {
                    method: 'POST',
                    body: JSON.stringify({
                        name,
                        token,
                        password,
                        password_confirmation: passwordConfirmation,
                    }),
                },
            );
            setNotice(res.message);
            setStep('done');
        } catch (err) {
            setError(
                err instanceof Error
                    ? err.message
                    : 'Gagal memperbarui password.',
            );
        } finally {
            setBusy(false);
        }
    }

    return (
        <>
            <Head title="Pemulihan Password" />

            <div className="space-y-5">
                {notice && (
                    <div
                        role="status"
                        className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900"
                    >
                        {notice}
                    </div>
                )}

                {error && (
                    <div
                        role="alert"
                        className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-900"
                    >
                        {error}
                    </div>
                )}

                {step === 'request' && (
                    <form onSubmit={handleSubmitRequest} className="space-y-4">
                        <div className="grid gap-1.5">
                            <Label
                                htmlFor="reset-name"
                                className="flex items-center gap-1.5 text-sm font-medium text-[#2c3b31]"
                            >
                                <User className="size-3.5 text-[#5b6d61]" />
                                Nama Akun
                            </Label>
                            <Input
                                id="reset-name"
                                type="text"
                                required
                                autoFocus
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="Masukkan nama akun Anda"
                                className="h-11 rounded-xl border-[#d8e1d6] bg-white px-4 text-sm shadow-none"
                            />
                        </div>

                        <Button
                            type="submit"
                            disabled={busy}
                            className="h-11 w-full rounded-xl bg-[#1f5a37] text-sm font-semibold text-white hover:bg-[#17462a]"
                        >
                            {busy && <Spinner />}
                            Ajukan Permintaan ke Manager
                        </Button>

                        <button
                            type="button"
                            onClick={() => {
                                setError('');
                                setNotice('');
                                setStep('verify-email');
                            }}
                            className="w-full text-center text-xs font-medium text-[#1f5a37] hover:underline"
                        >
                            Sudah disetujui Manager? Lanjut verifikasi email
                        </button>
                    </form>
                )}

                {step === 'verify-email' && (
                    <form onSubmit={handleSendOtp} className="space-y-4">
                        <div className="rounded-xl border border-[#dce4da] bg-[#f4f6f3] px-3.5 py-3 text-xs leading-relaxed text-[#4d5e53]">
                            Setelah Manager menyetujui permintaan Anda, masukkan{' '}
                            <strong>Nama Akun</strong> dan{' '}
                            <strong>Email Terdaftar</strong> untuk menerima kode
                            OTP verifikasi.
                        </div>

                        <div className="grid gap-1.5">
                            <Label
                                htmlFor="verify-name"
                                className="flex items-center gap-1.5 text-sm font-medium text-[#2c3b31]"
                            >
                                <User className="size-3.5 text-[#5b6d61]" />
                                Nama Akun
                            </Label>
                            <Input
                                id="verify-name"
                                type="text"
                                required
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="Masukkan nama akun Anda"
                                className="h-11 rounded-xl border-[#d8e1d6] bg-white px-4 text-sm shadow-none"
                            />
                        </div>

                        <div className="grid gap-1.5">
                            <Label
                                htmlFor="verify-email"
                                className="flex items-center gap-1.5 text-sm font-medium text-[#2c3b31]"
                            >
                                <Mail className="size-3.5 text-[#5b6d61]" />
                                Email Terdaftar
                            </Label>
                            <Input
                                id="verify-email"
                                type="email"
                                required
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="nama@email.com"
                                className="h-11 rounded-xl border-[#d8e1d6] bg-white px-4 text-sm shadow-none"
                            />
                        </div>

                        <Button
                            type="submit"
                            disabled={busy}
                            className="h-11 w-full rounded-xl bg-[#1f5a37] text-sm font-semibold text-white hover:bg-[#17462a]"
                        >
                            {busy && <Spinner />}
                            Kirim Kode OTP ke Email
                        </Button>
                    </form>
                )}

                {step === 'verify-otp' && (
                    <form onSubmit={handleVerifyOtp} className="space-y-4">
                        <div className="grid gap-1.5">
                            <Label
                                htmlFor="verify-otp"
                                className="flex items-center gap-1.5 text-sm font-medium text-[#2c3b31]"
                            >
                                <ShieldCheck className="size-3.5 text-[#5b6d61]" />
                                Kode OTP (6 digit)
                            </Label>
                            <Input
                                id="verify-otp"
                                type="text"
                                inputMode="numeric"
                                maxLength={6}
                                required
                                autoFocus
                                value={otp}
                                onChange={(e) =>
                                    setOtp(e.target.value.replace(/\D/g, ''))
                                }
                                placeholder="Masukkan 6 digit kode OTP"
                                className="h-11 rounded-xl border-[#d8e1d6] bg-white px-4 text-center text-base tracking-[0.25em] shadow-none"
                            />
                        </div>

                        <Button
                            type="submit"
                            disabled={busy || otp.length !== 6}
                            className="h-11 w-full rounded-xl bg-[#1f5a37] text-sm font-semibold text-white hover:bg-[#17462a]"
                        >
                            {busy && <Spinner />}
                            Verifikasi Kode OTP
                        </Button>
                    </form>
                )}

                {step === 'reset' && (
                    <form onSubmit={handleCompleteReset} className="space-y-4">
                        <div className="grid gap-1.5">
                            <Label
                                htmlFor="new-password"
                                className="flex items-center gap-1.5 text-sm font-medium text-[#2c3b31]"
                            >
                                <KeyRound className="size-3.5 text-[#5b6d61]" />
                                Password Baru
                            </Label>
                            <PasswordInput
                                id="new-password"
                                required
                                autoFocus
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="Masukkan password baru"
                                className="h-11 rounded-xl border-[#d8e1d6] bg-white px-4 text-sm shadow-none"
                            />
                        </div>

                        <div className="grid gap-1.5">
                            <Label
                                htmlFor="confirm-password"
                                className="text-sm font-medium text-[#2c3b31]"
                            >
                                Konfirmasi Password Baru
                            </Label>
                            <PasswordInput
                                id="confirm-password"
                                required
                                value={passwordConfirmation}
                                onChange={(e) =>
                                    setPasswordConfirmation(e.target.value)
                                }
                                placeholder="Ulangi password baru"
                                className="h-11 rounded-xl border-[#d8e1d6] bg-white px-4 text-sm shadow-none"
                            />
                        </div>

                        <Button
                            type="submit"
                            disabled={busy}
                            className="h-11 w-full rounded-xl bg-[#1f5a37] text-sm font-semibold text-white hover:bg-[#17462a]"
                        >
                            {busy && <Spinner />}
                            Simpan Password Baru
                        </Button>
                    </form>
                )}

                {step === 'done' && (
                    <div className="space-y-4 text-center">
                        <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-emerald-100 text-[#1f5a37]">
                            <CheckCircle2 className="size-6" />
                        </div>
                        <Button
                            asChild
                            className="h-11 w-full rounded-xl bg-[#1f5a37] text-sm font-semibold text-white hover:bg-[#17462a]"
                        >
                            <Link href={login()}>Kembali ke Halaman Login</Link>
                        </Button>
                    </div>
                )}

                <div className="text-center text-sm text-[#5d6e63]">
                    <span>Ingat password Anda? </span>
                    <Link
                        href={login()}
                        className="font-medium text-[#1f5a37] hover:underline"
                    >
                        Kembali ke Login
                    </Link>
                </div>
            </div>
        </>
    );
}

ForgotPassword.layout = {
    title: 'Pemulihan Password',
    description:
        'Ajukan permintaan perubahan password yang akan diverifikasi oleh Manager',
};
