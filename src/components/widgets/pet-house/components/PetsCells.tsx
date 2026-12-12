import { Typography } from "@aure/ui/typography";
import { usePetHouse } from '../hooks/usePetHouse'
import PetWithCell from './PetWithCell'

export default function PetsCells() {

    const { data, alivePets, deadPets } = usePetHouse()

    const availableCells = 4 - alivePets.length;


    if (data.length === 0) {
        return (
            <div className="flex-1 min-h-0 flex-center">

                <Typography variant="sm">
                    Make born your first pet
                </Typography>

            </div>
        )
    }

    return (
        <div className="flex-1 min-h-0 grid grid-cols-2 grid-rows-2">
            {alivePets.map(pet => (
                <PetWithCell key={pet.id} pet={pet} />
            ))}
            {deadPets.slice(0, availableCells).map(pet => (
                <PetWithCell key={pet.id} pet={pet} />
            ))}
        </div>
    )
}
