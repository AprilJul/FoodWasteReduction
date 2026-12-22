import { Form, Head } from '@inertiajs/react';
import { Lock, Mail, User } from 'lucide-react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { login } from '@/routes';
import { store } from '@/routes/register';

type Props = {
    passwordRules: string;
};

export default function Register({ passwordRules }: Props) {
    return (
        <>
            <Head title="Buat akun" />
            <Form
                {...store.form()}
                resetOnSuccess={['password', 'password_confirmation']}
                disableWhileProcessing
                className="flex flex-col gap-5"
            >
                {({ processing, errors }) => (
                    <>
                        <div className="grid gap-4">
                            <div className="grid gap-1.5">
                                <Label
                                    htmlFor="name"
                                    className="flex items-center gap-1.5 text-sm font-medium text-[#2c3b31]"
                                >
                                    <User className="size-3.5 text-[#5b6d61]" />
                                    Nama lengkap
                                </Label>
                                <Input
                                    id="name"
                                    type="text"
                                    required
                                    autoFocus
                                    tabIndex={1}
                                    autoComplete="name"
                                    name="name"
                                    placeholder="Masukkan nama lengkap"
                                    className="h-11 rounded-xl border-[#d8e1d6] bg-white px-4 text-sm shadow-none focus-visible:border-[#1f5a37] focus-visible:ring-[#1f5a37]/20"
                                />
                                <InputError
                                    message={errors.name}
                                    className="mt-1"
                                />
                            </div>

                            <div className="grid gap-1.5">
                                <Label
                                    htmlFor="email"
                                    className="flex items-center gap-1.5 text-sm font-medium text-[#2c3b31]"
                                >
                                    <Mail className="size-3.5 text-[#5b6d61]" />
                                    Email
                                </Label>
                                <Input
                                    id="email"
                                    type="email"
                                    required
                                    tabIndex={2}
                                    autoComplete="email"
                                    name="email"
                                    placeholder="nama@email.com"
                                    className="h-11 rounded-xl border-[#d8e1d6] bg-white px-4 text-sm shadow-none focus-visible:border-[#1f5a37] focus-visible:ring-[#1f5a37]/20"
                                />
                                <InputError message={errors.email} />
                            </div>

                            <div className="grid gap-1.5">
                                <Label
                                    htmlFor="password"
                                    className="flex items-center gap-1.5 text-sm font-medium text-[#2c3b31]"
                                >
                                    <Lock className="size-3.5 text-[#5b6d61]" />
                                    Password
                                </Label>
                                <PasswordInput
                                    id="password"
                                    required
                                    tabIndex={3}
                                    autoComplete="new-password"
                                    name="password"
                                    placeholder="Buat password"
                                    passwordrules={passwordRules}
                                    className="h-11 rounded-xl border-[#d8e1d6] bg-white px-4 text-sm shadow-none focus-visible:border-[#1f5a37] focus-visible:ring-[#1f5a37]/20"
                                />
                                <InputError message={errors.password} />
                            </div>

                            <div className="grid gap-1.5">
                                <Label
                                    htmlFor="password_confirmation"
                                    className="flex items-center gap-1.5 text-sm font-medium text-[#2c3b31]"
                                >
                                    <Lock className="size-3.5 text-[#5b6d61]" />
                                    Konfirmasi password
                                </Label>
                                <PasswordInput
                                    id="password_confirmation"
                                    required
                                    tabIndex={4}
                                    autoComplete="new-password"
                                    name="password_confirmation"
                                    placeholder="Ulangi password"
                                    passwordrules={passwordRules}
                                    className="h-11 rounded-xl border-[#d8e1d6] bg-white px-4 text-sm shadow-none focus-visible:border-[#1f5a37] focus-visible:ring-[#1f5a37]/20"
                                />
                                <InputError
                                    message={errors.password_confirmation}
                                />
                            </div>

                            <Button
                                type="submit"
                                className="mt-2 h-11 w-full rounded-xl bg-[#1f5a37] text-sm font-semibold text-white shadow-sm hover:bg-[#17462a]"
                                tabIndex={5}
                                disabled={processing}
                                data-test="register-user-button"
                            >
                                {processing && <Spinner />}
                                Buat Akun
                            </Button>
                        </div>

                        <div className="text-center text-sm text-[#5d6e63]">
                            Sudah memiliki akun?{' '}
                            <TextLink
                                href={login()}
                                tabIndex={6}
                                className="font-semibold text-[#1f5a37]"
                            >
                                Login
                            </TextLink>
                        </div>
                    </>
                )}
            </Form>
        </>
    );
}

Register.layout = {
    title: 'Daftar ke FRS',
    description: 'Lengkapi data di bawah ini untuk membuat akun baru',
};
