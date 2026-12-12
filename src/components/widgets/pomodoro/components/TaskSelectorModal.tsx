import { PencilIcon, PlusIcon, TrashIcon } from 'lucide-react'
import { useState } from 'react'
import { toast } from "@aure/ui/toast"

import { Typography } from "@aure/ui/typography";
import { Button } from "@aure/ui/button";
import { ModalHeader } from "@aure/ui/modal";
import { ModalWrapper } from "@aure/ui/modal";
import { TextInput } from "@aure/ui/text-input";
import { usePomodoro } from '../hooks/usePomodoro'
import { type PomodoroTask } from '../types'

interface TaskSelectorModalProps {
    open: boolean
    onClose: () => void
}

type FormMode = 'idle' | 'create' | 'edit'

export default function TaskSelectorModal({ open, onClose }: TaskSelectorModalProps) {
    // 🌟 Added updateTask and deleteTask
    const { tasks, currentTaskId, setCurrentTask, createTask, updateTask, deleteTask } = usePomodoro()
    const [formMode, setFormMode] = useState<FormMode>('idle')
    const [formName, setFormName] = useState('')
    const [editingTaskId, setEditingTaskId] = useState<number | null>(null)

    const resetForm = () => {
        setFormMode('idle')
        setFormName('')
        setEditingTaskId(null)
    }

    const handleClose = () => {
        resetForm()
        onClose()
    }

    const handleSelectTask = async (taskId: number | undefined) => {
        await setCurrentTask(taskId)
        onClose()
    }

    const startCreate = () => {
        setFormMode('create')
        setFormName('')
    }

    const startEdit = (task: PomodoroTask) => {
        setFormMode('edit')
        setEditingTaskId(task.id)
        setFormName(task.name)
    }

    const handleSaveTask = async () => {
        if (!formName.trim()) return

        if (formMode === 'create') {
            const id = await createTask(formName.trim())
            await setCurrentTask(id)
            toast.success(`Task "${formName.trim()}" created!`)
        } else if (formMode === 'edit' && editingTaskId !== null) {
            await updateTask(editingTaskId, { name: formName.trim() })
            toast.success(`Task "${formName.trim()}" updated!`)
        }

        resetForm()

        if (formMode === 'create') {
            onClose()
        }
        if (formMode === 'edit') {
            setFormMode("idle")
        }
    }

    const handleDeleteTask = async (taskId: number) => {
        await deleteTask(taskId)
        toast.success('Task deleted')
        if (editingTaskId === taskId) {
            resetForm()
        }
    }

    return (
        <ModalWrapper open={open} onClose={handleClose}>
            <div className="rounded-3xl glass flex flex-col w-full max-h-[80vh] overflow-hidden">
                <div className="flex-1 min-h-0 p-3 md:p-5 flex flex-col gap-4 overflow-y-scroll scrollbar-none">
                <ModalHeader title="Select Task" onClose={handleClose} />

                {/* Existing Tasks */}
                <div className="flex flex-col gap-2">
                    <Typography variant="xs" weight="medium" className="text-muted-foreground">
                        Your Tasks
                    </Typography>

                    {tasks.length === 0 && (
                        <Typography variant="sm" className="text-muted-foreground text-center py-2">
                            No tasks created yet.
                        </Typography>
                    )}
                    {tasks.map((task) => (
                        <div key={task.id} className="flex-row-center gap-x-1 h-9">
                            <Button
                                onClick={() => handleSelectTask(task.id)}
                                size="sm"
                                variant={currentTaskId === task.id ? "primary-active" : "primary"}
                                className="flex-1 justify-start"
                            >
                                <Typography variant="sm" weight="medium">
                                    {task.name}
                                </Typography>
                            </Button>

                            <Button
                                variant="warning"
                                size="icon-sm"
                                onClick={() => startEdit(task)}
                                title="Edit task"
                                className='h-full'
                            >
                                <PencilIcon className="size-4" />
                            </Button>

                            <Button
                                variant="destructive"
                                size="icon-sm"
                                onClick={() => handleDeleteTask(task.id)}
                                title="Delete task"
                                className='h-full'
                            >
                                <TrashIcon className="size-4" />
                            </Button>
                        </div>
                    ))}

                </div>

                {/* Form Section */}
                <div className="flex flex-col gap-3 pt-2 border-t border-border">
                    {formMode === 'idle' ? (
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={startCreate}
                            leftIcon={<PlusIcon className="size-4" />}
                            className="w-full"
                        >
                            <Typography variant='xs' weight='medium'>
                                Create New Task
                            </Typography>
                        </Button>
                    ) : (
                        <div className="flex flex-col gap-3">
                            {/* 🌟 Form Label */}
                            <Typography variant="xs" weight="semibold" className="text-muted-foreground">
                                {formMode === 'create' ? 'Create New Task' : 'Edit Task'}
                            </Typography>

                            {/* 🌟 Name Input with Label */}
                            <div className="flex flex-col gap-1.5">
                                <Typography variant="xs" weight="medium" className="text-foreground">
                                    Name
                                </Typography>
                                <TextInput
                                    value={formName}
                                    onChange={(e) => setFormName(e.target.value)}
                                    placeholder="Task name..."
                                    autoFocus
                                    className="px-3 py-1.5 text-sm"
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' && formName.trim()) {
                                            handleSaveTask()
                                        }
                                    }}
                                />
                            </div>



                            <div className="flex gap-2 mt-1">
                                <Button variant="ghost" size="sm" onClick={resetForm} title="Cancel">
                                    <Typography variant='xs' weight='medium'>
                                        Cancel
                                    </Typography>
                                </Button>
                                <Button
                                    variant="primary-active"
                                    size="sm"
                                    className="flex-1"
                                    onClick={handleSaveTask}
                                    disabled={!formName.trim()}
                                >
                                    <Typography variant='xs' weight='medium'>
                                        {formMode === 'create' ? 'Create & Select' : 'Save Changes'}
                                    </Typography>
                                </Button>
                            </div>
                        </div>
                    )}
                </div>
                </div>
            </div>
        </ModalWrapper>
    )
}