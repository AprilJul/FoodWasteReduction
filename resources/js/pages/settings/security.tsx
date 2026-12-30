import { Form, Head, router } from '@inertiajs/react';
import { ShieldCheck } from 'lucide-react';
import { useRef, useState } from 'react';
import SecurityController from '@/actions/App/Http/Controllers/Settings/SecurityController';
import Heading from '@/components/heading';
import InputError from '@/components/input-error';
import type { Props as ManagePasskeysProps } from '@/components/manage-passkeys';
import ManagePasskeys from '@/components/manage-passkeys';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { store as confirmPasswordStore } from '@/routes/password/confirm';
import { edit as editProfile } from '@/routes/profile';
import { edit } from '@/routes/security';

type Props = {
    passwordConfirmed: boolean;
    passwordRules: string;
} & ManagePasskeysProps;

export default function Security(props: Props) {
    const passwordInput = useRef<HTMLInputElement>(null);
    const currentPasswordInput = useRef<HTMLInputElement>(null);
    const [verified, setVerified] = useState(props.passwordConfirmed);
    const [verifyModalOpen, setVerifyModalOpen] = useState(
        !props.passwordConfirmed,
    );

    function handleCancelVerification() {
        setVerifyModalOpen(false);
        router.visit(editProfile());
    }

    return (
        <>
            <Head title="Pengaturan Keamanan" />

            <h1 className="sr-only">Pengaturan Keamanan</h1>

            <Dialog
                open={verifyModalOpen}
                onOpenChange={(open) => {
                    if (!open && !verified) {
                        handleCancelVerification();
                    } else {
                        setVerifyModalOpen(open);
                    }
                }}
            >
                <DialogContent showCloseButton={false} className="sm:max-w-md">
                    <DialogHeader>
                        <div className="mb-1 flex items-center gap-2.5">
                            <span className="flex size-9 items-center justify-center rounded-xl bg-secondary text-primary">
                                <ShieldCheck
                                    className="size-4"
                                    aria-hidden="true"
                                />
                            </span>
                            <DialogTitle>Verifikasi Identitas</DialogTitle>
                        </div>
                        <DialogDescription>
                            Masukkan password Anda untuk memverifikasi identitas
                            sebelum melanjutkan.
                        </DialogDescription>
                    </DialogHeader>

                    <Form
                        {...confirmPasswordStore.form()}
                        resetOnError={['password']}
                        onSuccess={() => {
                            setVerified(true);
                            setVerifyModalOpen(false);
                        }}
                        className="space-y-4"
                    >
                        {({ errors, processing }) => (
                            <>
                                <div className="grid gap-2">
                                    <Label htmlFor="verify_identity_password">
                                        Password
                                    </Label>
                                    <PasswordInput
                                        id="verify_identity_password"
                                        name="password"
                                        required
                                        autoFocus
                                        autoComplete="current-password"
                                        placeholder="Masukkan password Anda"
                                    />
                                    <InputError message={errors.password} />
                                </div>

                                <DialogFooter className="gap-2 pt-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={handleCancelVerification}
                                        disabled={processing}
                                    >
                                        Batal
                                    </Button>
                                    <Button
                                        type="submit"
                                        disabled={processing}
                                        data-test="confirm-identity-button"
                                    >
                                        {processing && <Spinner />}
                                        Verifikasi
                                    </Button>
                                </DialogFooter>
                            </>
                        )}
                    </Form>
                </DialogContent>
            </Dialog>

            <div className="space-y-6">
                <Heading
                    variant="small"
                    title="Perbarui Password"
                    description="Pastikan akun Anda menggunakan password yang panjang dan acak agar tetap aman"
                />

                <Form
                    {...SecurityController.update.form()}
                    options={{
                        preserveScroll: true,
                    }}
                    resetOnError={[
                        'password',
                        'password_confirmation',
                        'current_password',
                    ]}
                    resetOnSuccess
                    onError={(errors) => {
                        if (errors.password) {
                            passwordInput.current?.focus();
                        }

                        if (errors.current_password) {
                            currentPasswordInput.current?.focus();
                        }
                    }}
                    className="space-y-6"
                >
                    {({ errors, processing }) => (
                        <>
                            <div className="grid gap-2">
                                <Label htmlFor="current_password">
                                    Password saat ini
                                </Label>

                                <PasswordInput
                                    id="current_password"
                                    ref={currentPasswordInput}
                                    name="current_password"
                                    className="mt-1 block w-full"
                                    autoComplete="current-password"
                                    placeholder="Password saat ini"
                                />

                                <InputError message={errors.current_password} />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="password">Password baru</Label>

                                <PasswordInput
                                    id="password"
                                    ref={passwordInput}
                                    name="password"
                                    className="mt-1 block w-full"
                                    autoComplete="new-password"
                                    placeholder="Password baru"
                                    passwordrules={props.passwordRules}
                                />

                                <InputError message={errors.password} />
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="password_confirmation">
                                    Konfirmasi password
                                </Label>

                                <PasswordInput
                                    id="password_confirmation"
                                    name="password_confirmation"
                                    className="mt-1 block w-full"
                                    autoComplete="new-password"
                                    placeholder="Konfirmasi password"
                                    passwordrules={props.passwordRules}
                                />

                                <InputError
                                    message={errors.password_confirmation}
                                />
                            </div>

                            <div className="flex items-center gap-4">
                                <Button
                                    disabled={processing}
                                    data-test="update-password-button"
                                >
                                    Simpan
                                </Button>
                            </div>
                        </>
                    )}
                </Form>
            </div>

            <ManagePasskeys
                canManagePasskeys={props.canManagePasskeys}
                passkeys={props.passkeys}
            />
        </>
    );
}

Security.layout = {
    breadcrumbs: [
        {
            title: 'Pengaturan Keamanan',
            href: edit(),
        },
    ],
};
