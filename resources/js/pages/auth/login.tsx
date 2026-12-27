import { Form, Head } from '@inertiajs/react';
import { Lock, User } from 'lucide-react';
import InputError from '@/components/input-error';
import PasskeyVerify from '@/components/passkey-verify';
import PasswordInput from '@/components/password-input';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { register } from '@/routes';
import { store } from '@/routes/login';
import { request } from '@/routes/password';

type Props = {
    status?: string;
    canResetPassword: boolean;
};

export default function Login({ status, canResetPassword }: Props) {
    return (
        <>
            <Head title="Masuk ke FRS" />

            <PasskeyVerify
                separator="Atau masuk dengan nama & password"
                separatorClassName="bg-[#f8faf7] text-[#5d6e63]"
            />

            {status && (
                <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
                    {status}
                </div>
            )}

            <Form
                {...store.form()}
                resetOnSuccess={['password']}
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
                                    Nama
                                </Label>
                                <Input
                                    id="name"
                                    type="text"
                                    name="name"
                                    required
                                    autoFocus
                                    tabIndex={1}
                                    autoComplete="username"
                                    placeholder="Masukkan nama akun"
                                    className="h-11 rounded-xl border-[#d8e1d6] bg-white px-4 text-sm shadow-none focus-visible:border-[#1f5a37] focus-visible:ring-[#1f5a37]/20"
                                />
                                <InputError message={errors.name} />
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
                                    name="password"
                                    required
                                    tabIndex={2}
                                    autoComplete="current-password"
                                    placeholder="Masukkan password"
                                    className="h-11 rounded-xl border-[#d8e1d6] bg-white px-4 text-sm shadow-none focus-visible:border-[#1f5a37] focus-visible:ring-[#1f5a37]/20"
                                />
                                <InputError message={errors.password} />
                            </div>

                            <div className="flex items-center justify-between pt-0.5">
                                <div className="flex items-center gap-2.5">
                                    <Checkbox
                                        id="remember"
                                        name="remember"
                                        tabIndex={3}
                                        className="border-[#c5d1c3] data-[state=checked]:border-[#1f5a37] data-[state=checked]:bg-[#1f5a37]"
                                    />
                                    <Label
                                        htmlFor="remember"
                                        className="cursor-pointer text-sm font-normal text-[#3b4b41]"
                                    >
                                        Ingat saya
                                    </Label>
                                </div>

                                {canResetPassword && (
                                    <TextLink
                                        href={request()}
                                        className="text-sm font-medium text-[#1f5a37] no-underline hover:underline"
                                        tabIndex={5}
                                    >
                                        Lupa password?
                                    </TextLink>
                                )}
                            </div>

                            <Button
                                type="submit"
                                className="mt-2 h-11 w-full rounded-xl bg-[#1f5a37] text-sm font-semibold text-white shadow-sm hover:bg-[#17462a]"
                                tabIndex={4}
                                disabled={processing}
                                data-test="login-button"
                            >
                                {processing && <Spinner />}
                                Login
                            </Button>
                        </div>

                        <div className="relative flex items-center py-1">
                            <div className="flex-1 border-t border-[#dde5db]" />
                            <span className="px-3 text-xs font-medium text-[#708176]">
                                atau
                            </span>
                            <div className="flex-1 border-t border-[#dde5db]" />
                        </div>

                        <Button
                            type="button"
                            variant="outline"
                            asChild
                            className="h-11 w-full rounded-xl border-[#d5dfd3] bg-white text-sm font-medium text-[#223328] hover:bg-[#edf3eb]"
                        >
                            <TextLink
                                href={register()}
                                tabIndex={6}
                                className="no-underline"
                            >
                                Daftar Akun Baru
                            </TextLink>
                        </Button>
                    </>
                )}
            </Form>
        </>
    );
}

Login.layout = {
    title: 'Masuk ke FRS',
    description: 'Silakan login menggunakan akun Anda',
};
