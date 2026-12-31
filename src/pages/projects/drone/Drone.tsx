import { ProjectTag } from '../../../components/ProjectTag';
import EngineeringProjectPage from '../../../components/project/EngineeringProjectPage';
import { makeGenericProject } from '../../../components/project/GenericProjectPage';
import { ProjectBlurb } from '../../ProjectsPage';
import body from './drone.md';

export function DroneProject(props: { onExit: () => void; key: string }) {
    return (
        <EngineeringProjectPage
            title={'Mini-Drone'}
            image={'/projects/drone/drone-esc.jpeg'}
            {...props}
            body={body}
            model={{
                src: '/projects/drone/assembled.stl',
                explodedSrc: '/projects/drone/exploded.stl',
                maxPoints: 400,
                scale: 0.95,
            }}
        />
    );
}

const DroneData: ProjectBlurb = {
    id: 'drone',
    title: 'Drone ESC',

    image: '/projects/drone/drone-esc.jpeg',
    blurb: (
        <>
            <p>
                Designed and built a custom electronic speed controller (ESC) around the STSPIN32F0A processor, containing a three-phase gate driver and a STM microprocesor. This ESC drives a brushless drone motor without position sensing by reading the back-EMF on the motor's undriven phase. Currently in the process of building a full mini-drone using this ESC. 
            </p>
            <a href='#/projects/drone'>View the Project</a>
            {/* <a href='https://github.com/BananasAmIRite/drone'>View the Project</a> */}
        </>
    ),
    projPage: makeGenericProject(DroneProject),
    allowReadMore: true,
    tags: [ProjectTag.WORK_IN_PROGRESS, ProjectTag.ELECTRONICS],
};

export default DroneData;
