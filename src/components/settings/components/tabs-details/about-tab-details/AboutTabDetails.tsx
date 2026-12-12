import { useState } from "react";
import {
    Accordion,
    AccordionItem,
    AccordionPanel,
    AccordionTrigger,
} from "@aure/ui/accordion";
import { Badge } from "@aure/ui/badge";
import { Button } from "@aure/ui/button";
import { TextInput } from "@aure/ui/text-input";
import { toast } from "@aure/ui/toast";
import { Typography } from "@aure/ui/typography";
import { copyToClipboard } from "@/helpers";
import { formatDisplayDate } from "@/helpers/date";
import { changelog } from "@/lib/changelog";
import { CopyCheckIcon, CopyIcon, HeartIcon, MailIcon, SendIcon } from 'lucide-react'
import { GithubIcon } from '@/components/icons'
import { SettingCard } from "../../shared"

const GITHUB_REPO_URL =
    import.meta.env.VITE_GITHUB_REPO_URL ||
    'https://github.com/alizs10/aure-homepage-chrome-extension'

export default function AboutTabDetails() {
    const latestRelease = changelog[0];
    const [copied, setCopied] = useState(false);

    async function handleCopy() {
        if (copied) return;
        await copyToClipboard(import.meta.env.VITE_WALLET_ADDRESS);
        setCopied(true);
        toast.success("Wallet address copied!");
        setTimeout(() => setCopied(false), 2000);
    }

    return (
        <div className="h-fit flex-1 flex flex-col gap-y-8">
            <SettingCard>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="flex flex-col gap-y-0.5">
                        <Typography variant="xs" className="text-muted-foreground">
                            App Name
                        </Typography>
                        <Typography variant="sm" weight="semibold">
                            {import.meta.env.VITE_APP_NAME}
                        </Typography>
                    </div>

                    <div className="flex flex-col gap-y-0.5">
                        <Typography variant="xs" className="text-muted-foreground">
                            Version
                        </Typography>
                        <Typography variant="sm" weight="semibold">
                            {import.meta.env.VITE_APP_VERSION}
                        </Typography>
                    </div>

                    <div className="flex flex-col gap-y-0.5">
                        <Typography variant="xs" className="text-muted-foreground">
                            Release
                        </Typography>
                        <Typography variant="sm" weight="semibold" className="text-primary">
                            {import.meta.env.VITE_VERSION_NAME}
                        </Typography>
                    </div>

                    <div className="flex flex-col gap-y-0.5">
                        <Typography variant="xs" className="text-muted-foreground">
                            Last Updated
                        </Typography>
                        <Typography variant="sm" weight="semibold">
                            {import.meta.env.VITE_VERSION_DATE}
                        </Typography>
                    </div>
                </div>
            </SettingCard>

            {latestRelease && (
                <Accordion className="w-full">
                    <AccordionItem value="whats-new">
                        <AccordionTrigger>
                            <div className="flex items-center gap-x-2">
                                <Typography variant="md" weight="semibold" as="span">
                                    What&apos;s New
                                </Typography>
                                <Badge variant="secondary" size="xs">
                                    v{latestRelease.version}
                                </Badge>
                            </div>
                        </AccordionTrigger>
                        <AccordionPanel>
                            <div className="flex flex-col gap-y-2 pt-2">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <Typography variant="sm" weight="semibold" className="text-primary">
                                        {latestRelease.title}
                                    </Typography>
                                    {latestRelease.date && (
                                        <Typography variant="xs" className="text-muted-foreground">
                                            {formatDisplayDate(latestRelease.date)}
                                        </Typography>
                                    )}
                                </div>
                                <div
                                    className="changelog-content text-xs"
                                    dangerouslySetInnerHTML={{ __html: latestRelease.contentHtml }}
                                />
                            </div>
                        </AccordionPanel>
                    </AccordionItem>
                </Accordion>
            )}

            <div className="flex flex-col gap-y-2">
                <Typography variant="md" weight='semibold' as="h3">
                    Let&apos;s Connect
                </Typography>

                <Typography variant="sm" className="text-muted-foreground">
                    Whether you&apos;d like to collaborate, report a bug, suggest a feature,
                    or just say hello, I&apos;d love to hear from you.
                </Typography>

                <div className="mt-4 flex flex-wrap gap-2">
                    <Button
                        variant='primary'
                        size='sm'
                        href={GITHUB_REPO_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        leftIcon={<GithubIcon className="size-4.5" />}
                    >
                        <Typography variant="xs" weight="medium">
                            GitHub
                        </Typography>
                    </Button>

                    <Button
                        variant='primary'
                        size='sm'
                        href="https://t.me/alizs10"
                        target="_blank"
                        rel="noopener noreferrer"
                        leftIcon={<SendIcon className="size-4.5" />}
                    >
                        <Typography variant="xs" weight="medium">
                            @alizs10
                        </Typography>
                    </Button>

                    <Button
                        variant='primary'
                        size='sm'
                        href="mailto:alizswork@gmail.com"
                        leftIcon={<MailIcon className="size-4.5" />}
                    >
                        <Typography variant="xs" weight="medium">
                            alizswork@gmail.com
                        </Typography>
                    </Button>
                </div>
            </div>

            <div className="flex flex-col gap-y-2">
                <div className="flex-row-center gap-x-2">
                    <HeartIcon className="size-5 text-destructive shrink-0" />

                    <Typography variant="md" weight='semibold' as="h3">
                        Support the Project
                    </Typography>
                </div>

                <Typography variant="sm" className="text-muted-foreground">
                    Enjoying the extension? Your support helps fund future features and improvements.
                </Typography>

                <div className="mt-4 flex flex-col gap-y-1.5 w-full max-w-lg">
                    <Typography variant="sm" weight="medium">
                        {import.meta.env.VITE_WALLET_NETWORK}
                    </Typography>

                    <div className="flex items-stretch gap-x-2">
                        <div className="flex-1 min-w-0">
                            <TextInput
                                className="text-sm w-full text-muted-foreground font-mono"
                                value={import.meta.env.VITE_WALLET_ADDRESS}
                                readOnly
                                aria-label="Wallet address"
                            />
                        </div>

                        <Button
                            onClick={handleCopy}
                            variant="success"
                            size="md"
                            aria-label="Copy wallet address"
                            leftIcon={
                                copied ? (
                                    <CopyCheckIcon className="size-4 text-success" />
                                ) : (
                                    <CopyIcon className="size-4" />
                                )
                            }
                            className="shrink-0"
                        >
                            <Typography variant="xs" weight="medium">
                                {copied ? "Copied" : "Copy"}
                            </Typography>
                        </Button>
                    </div>
                </div>
            </div>
        </div>
    )
}