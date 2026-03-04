import { Button } from "~/components/ui/button";
// const { Scoped, useStepper, steps, utils } = defineStepper(
//     { id: "step-1", title: "Step 1", description: "First step" },
//     { id: "step-2", title: "Step 2", description: "Second step" },
//     { id: "step-3", title: "Step 3", description: "Third step" }
// );
export default function Stepper({ steps, utils, stepper }: { steps: any, utils: any, stepper: any }) {

    const currentIndex = utils.getIndex(stepper.current.id);
    return (
        <>
            <div className="flex items-center justify-end gap-2">
                <span className="text-sm text-muted-foreground">
                    Step {currentIndex + 1} of {steps.length}
                </span>
                <div />
            </div>
            <nav aria-label="Checkout Steps" className="group my-4">
                <ol
                    className="flex items-center justify-between gap-2"
                    aria-orientation="horizontal"
                >
                    {stepper.all.map((step: any, index: number, array: any) => (
                        <div key={step.id}>
                            <li className="flex items-center gap-4 flex-shrink-0">
                                <Button
                                    type="button"
                                    role="tab"
                                    variant={index <= currentIndex ? 'default' : 'secondary'}
                                    aria-current={
                                        stepper.current.id === step.id ? 'step' : undefined
                                    }
                                    aria-posinset={index + 1}
                                    aria-setsize={steps.length}
                                    aria-selected={stepper.current.id === step.id}
                                    className="flex size-10 items-center justify-center rounded-full"
                                    onClick={() => stepper.goTo(step.id)}
                                >
                                    {index + 1}
                                </Button>
                                <div>
                                    <span className="text font-medium">{step.title}</span>
                                    <p className="text-sm text-gray-400 font-medium">{step.description}</p>
                                </div>
                            </li>
                            {/* {index < array.length - 1 && (
                                <Separator
                                    className={`flex-1 ${index < currentIndex ? 'bg-primary' : 'bg-muted'
                                        }`}
                                />
                            )} */}
                        </div>
                    ))}
                </ol>
            </nav>
        </>
    );
}