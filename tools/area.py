from math import sin,cos,tan,radians
# The map camera in the reference looks south. Local axes +x east, +z south.
trace=[(475,283),(533,269),(560,257),(598,251),(671,257),(742,262),(766,266),(864,272),(913,281),(962,298),(989,322),(1010,355),(1021,389),(1015,416),(997,449),(962,478),(888,496),(878,554),(789,563),(699,569),(660,575),(622,591),(545,601),(426,606),(332,603),(354,575),(382,524),(404,466),(431,409),(452,363),(470,313)]
def ground(px,py):
 h,t=radians(-173.27418537),radians(59.2289848)
 f=361/tan(radians(17.5))
 y=(439-py)/f
 depth=(2198.071* cos(t)+18.475-5)/(cos(t)-y*sin(t))
 right=(px-640)/f*depth
 forward=(sin(t)+y*cos(t))*depth-2198.071*sin(t)
 return [round(right*cos(h)+forward*sin(h)+.9,1),round(right*sin(h)-forward*cos(h)+1,1)]
outline=[ground(*p) for p in trace]
if __name__=='__main__':print(outline)
